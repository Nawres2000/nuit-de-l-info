// Mnémo copilot orchestrator.
// Pipeline: guard -> retrieval -> (cache) -> AI with timeout & circuit breaker
//           -> defensive parsing -> confidence fusion. Falls back to the
//           degraded (no-AI) answer on any failure: the service never breaks.
import { config } from '../config.js';
import { index, tours, exhibitById } from '../data.js';
import { normalize } from '../../../client/js/shared/text.js';
import { confidenceFromRelevance, RELEVANCE_THRESHOLD } from '../../../client/js/shared/retrieval.js';
import { prepare, composeDegradedAnswer, flagWarnings, toSource, LEVELS } from '../../../client/js/shared/copilot-core.js';
import { SYSTEM_PROMPT, buildUserMessage, parseModelOutput, mergeConfidence } from './prompt.js';
import { anthropicProvider } from './providers/anthropic.js';
import { makeOpenAICompatibleProvider } from './providers/openai-compatible.js';

const PROVIDERS = {
  anthropic: anthropicProvider,
  azure: makeOpenAICompatibleProvider('azure'),
  openai: makeOpenAICompatibleProvider('openai'),
  ollama: makeOpenAICompatibleProvider('ollama')
};

export function createCopilotService({ provider = PROVIDERS[config.copilot.provider] || null, options = config.copilot, now = () => Date.now() } = {}) {
  const cache = new Map();
  const breaker = { failures: 0, openUntil: 0 };
  const stats = { questions: 0, aiCalls: 0, aiErrors: 0, degraded: 0, refused: 0, cacheHits: 0, totalLatencyMs: 0, startedAt: new Date(now()).toISOString() };

  const aiAvailable = () => Boolean(provider && provider.isConfigured() && !options.forceDegraded);

  function status() {
    if (!aiAvailable()) return 'degrade';
    if (breaker.openUntil > now()) return 'circuit-ouvert';
    return 'ia';
  }

  function remember(key, value) {
    if (cache.size >= options.cacheSize) cache.delete(cache.keys().next().value);
    cache.set(key, value);
  }

  async function callAI(user) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);
    try {
      stats.aiCalls++;
      return await provider.complete({ system: SYSTEM_PROMPT, user, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function ask({ question, level = 'standard', forceDegraded = false }) {
    const started = now();
    stats.questions++;
    const lvl = LEVELS[level] ? level : 'standard';
    const prep = prepare({ question, level: lvl, index, tours });

    const finish = (answer) => {
      const latencyMs = now() - started;
      stats.totalLatencyMs += latencyMs;
      if (answer.mode === 'degrade') stats.degraded++;
      if (answer.mode === 'refus') stats.refused++;
      return { ...answer, level: lvl, latencyMs };
    };

    if (prep.final) return finish(prep.final);

    const { guard, retrieval } = prep;
    const extraWarnings = flagWarnings(guard.flags);

    const degraded = (reason) => {
      const a = composeDegradedAnswer({ question: guard.sanitized, level: lvl, retrieval, tours, reason });
      a.warnings.push(...extraWarnings);
      return finish(a);
    };

    if (forceDegraded || !aiAvailable()) return degraded('no-ai');
    if (breaker.openUntil > now()) return degraded('circuit-open');

    // Sobriety: no relevant sheet => the AI could only hallucinate. Do not call it.
    const relevant = retrieval.results.filter((r) => r.relevance >= RELEVANCE_THRESHOLD).slice(0, options.maxSources);
    if (!relevant.length) return degraded('no-ai');

    const cacheKey = `${lvl}|${normalize(guard.sanitized)}`;
    if (cache.has(cacheKey)) {
      stats.cacheHits++;
      return finish({ ...cache.get(cacheKey), aiCalls: 0, cached: true });
    }

    const exhibits = relevant.map((r) => r.ex);
    const user = buildUserMessage({ question: guard.sanitized, level: lvl, exhibits, tour: prep.tour });

    try {
      const result = await callAI(user);
      breaker.failures = 0;
      const parsed = parseModelOutput(result.text, new Set(exhibits.map((e) => e.id)));
      const retrievalConfidence = confidenceFromRelevance(retrieval.best);
      const sources = (parsed.sources.length ? parsed.sources : exhibits.map((e) => e.id))
        .map((id) => exhibitById.get(id))
        .filter(Boolean)
        .map(toSource);
      const warnings = [...parsed.warnings, ...extraWarnings];
      if (sources.some((s) => s.kind === 'futur')) warnings.push('Certaines sources sont des « souvenirs du futur » : de la fiction, pas des faits.');
      const answer = {
        mode: 'ia',
        answer: parsed.answer,
        limits: parsed.limits,
        sources,
        confidence: mergeConfidence(parsed.confidence, retrievalConfidence),
        warnings,
        aiCalls: 1,
        tour: prep.tour,
        model: result.model
      };
      remember(cacheKey, answer);
      return finish(answer);
    } catch (err) {
      stats.aiErrors++;
      breaker.failures++;
      if (breaker.failures >= 3) {
        breaker.openUntil = now() + 60_000;
        breaker.failures = 0;
      }
      console.warn(`[copilot] AI call failed (${err.code || err.status || err.name}): ${err.message}`);
      return degraded('ai-unavailable');
    }
  }

  function getStats() {
    const answered = stats.questions || 1;
    return {
      ...stats,
      avgLatencyMs: Math.round(stats.totalLatencyMs / answered),
      aiCallsPerQuestion: Number((stats.aiCalls / answered).toFixed(2)),
      status: status(),
      cacheSize: cache.size
    };
  }

  return { ask, getStats, status };
}
