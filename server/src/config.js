// Centralised configuration, read once from environment variables.
// Secrets are only ever read here, on the server: they are never sent to the browser.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '..', '..');
export const CLIENT_DIR = path.resolve(process.env.CLIENT_DIR || path.join(ROOT, 'client'));

// Minimal .env loader (no dependency). Real env vars always win.
function loadDotEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined && m[2] !== '') process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
loadDotEnv(path.join(ROOT, 'server', '.env'));
loadDotEnv(path.join(ROOT, '.env'));

const env = process.env;
const int = (v, d) => (Number.isFinite(Number(v)) && v !== undefined && v !== '' ? Number(v) : d);

function detectProvider() {
  const explicit = (env.COPILOT_PROVIDER || '').toLowerCase();
  if (explicit) return explicit;
  if (env.ANTHROPIC_API_KEY) return 'anthropic';
  if (env.AZURE_OPENAI_API_KEY && env.AZURE_OPENAI_ENDPOINT) return 'azure';
  if (env.OPENAI_API_KEY) return 'openai';
  return 'none';
}

const provider = detectProvider();

const DEFAULT_MODELS = {
  anthropic: 'claude-opus-5-5',
  openai: 'gpt-4o-mini',
  azure: env.AZURE_OPENAI_DEPLOYMENT || 'deployment',
  ollama: 'llama3.2',
  none: 'aucun'
};

export const config = {
  port: int(env.PORT, 3000),
  host: env.HOST || '0.0.0.0',
  copilot: {
    provider,
    model: env.COPILOT_MODEL || DEFAULT_MODELS[provider] || 'inconnu',
    effort: env.COPILOT_EFFORT || 'low',
    fallbacks: (env.COPILOT_FALLBACKS || 'on') !== 'off',
    timeoutMs: int(env.COPILOT_TIMEOUT_MS, 12000),
    rateLimitPerMin: int(env.COPILOT_RATE_LIMIT_PER_MIN, 20),
    cacheSize: int(env.COPILOT_CACHE_SIZE, 200),
    forceDegraded: env.COPILOT_FORCE_DEGRADED === 'true',
    maxSources: 4
  },
  secrets: {
    anthropicKey: env.ANTHROPIC_API_KEY || '',
    azureEndpoint: (env.AZURE_OPENAI_ENDPOINT || '').replace(/\/$/, ''),
    azureKey: env.AZURE_OPENAI_API_KEY || '',
    azureDeployment: env.AZURE_OPENAI_DEPLOYMENT || '',
    azureApiVersion: env.AZURE_OPENAI_API_VERSION || '2024-10-21',
    openaiBaseUrl: (env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    openaiKey: env.OPENAI_API_KEY || '',
    ollamaBaseUrl: (env.OLLAMA_BASE_URL || 'http://localhost:11434/v1').replace(/\/$/, '')
  }
};

/** Public, secret-free description of the configuration (for the transparency page). */
export function publicCopilotConfig() {
  const c = config.copilot;
  return {
    provider: c.provider,
    model: c.model,
    effort: c.provider === 'anthropic' ? c.effort : undefined,
    timeoutMs: c.timeoutMs,
    rateLimitPerMin: c.rateLimitPerMin,
    maxSources: c.maxSources,
    forceDegraded: c.forceDegraded
  };
}
