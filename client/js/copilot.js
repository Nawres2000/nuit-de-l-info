// Mnémo copilot — browser side.
// 1. Ask the server (which holds the API keys) with a timeout.
// 2. If the server is unreachable, or the visitor chose "Mode sans IA",
//    answer locally with the same shared retrieval code: 0 network call.
import { escapeHtml } from './shared/text.js';
import { prepare, composeDegradedAnswer, flagWarnings } from './shared/copilot-core.js';
import { MAX_QUESTION_LENGTH } from './shared/guard.js';
import { store } from './store.js';
import { announce } from './a11y.js';

let ctx; // { index, tours, exhibitById }
let serverAvailable = null; // null = unknown

export async function checkServer() {
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 3000);
    const res = await fetch('api/health', { signal: controller.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    serverAvailable = true;
    return data.copilot; // 'ia' | 'degrade' | 'circuit-ouvert'
  } catch {
    serverAvailable = false;
    return 'hors-ligne';
  }
}

export function localAnswer(question, level, reason) {
  const prep = prepare({ question, level, index: ctx.index, tours: ctx.tours });
  if (prep.final) return { ...prep.final, level, local: true };
  const a = composeDegradedAnswer({ question: prep.guard.sanitized, level, retrieval: prep.retrieval, tours: ctx.tours, reason });
  a.warnings.push(...flagWarnings(prep.guard.flags));
  return { ...a, level, local: true };
}

export async function ask(question, { level = 'standard', noAI = false } = {}) {
  const started = performance.now();
  if (noAI) return { ...localAnswer(question, level, 'no-ai'), latencyMs: Math.round(performance.now() - started) };
  if (serverAvailable !== false) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 20000);
      const res = await fetch('api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, level }),
        signal: controller.signal
      });
      clearTimeout(t);
      if (res.status === 429) {
        const body = await res.json().catch(() => ({}));
        return { ...localAnswer(question, level, 'ai-unavailable'), warnings: [body.error || 'Trop de questions : réponse locale sans IA.'] };
      }
      if (res.ok) return await res.json();
      if (res.status === 404 || res.status === 405) serverAvailable = false; // static hosting: no API
    } catch {
      serverAvailable = false;
    }
  }
  return { ...localAnswer(question, level, 'offline'), latencyMs: Math.round(performance.now() - started) };
}

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------

const MODE_LABELS = {
  ia: { text: 'Réponse IA', cls: 'mode-ia', icon: '🤖' },
  degrade: { text: 'Mode sans IA', cls: 'mode-degrade', icon: '🛟' },
  refus: { text: 'Requête refusée', cls: 'mode-refus', icon: '🛑' }
};
const CONF_LABELS = { haute: 'Confiance haute', moyenne: 'Confiance moyenne', faible: 'Confiance faible' };

function renderAnswer(a) {
  const mode = MODE_LABELS[a.mode] || MODE_LABELS.degrade;
  const paragraphs = String(a.answer)
    .split('\n')
    .filter(Boolean)
    .map((line) => (line.startsWith('•') ? `<li>${escapeHtml(line.slice(1).trim())}</li>` : `<p>${escapeHtml(line)}</p>`))
    .join('')
    .replace(/(<li>.*?<\/li>)+/gs, (m) => `<ul>${m}</ul>`);
  const sources = a.sources?.length
    ? `<div class="msg-sources"><span>Sources :</span> ${a.sources
        .map((s) => `<a href="#/oeuvre/${encodeURIComponent(s.id)}">${escapeHtml(s.title)} (${s.year})${s.kind === 'futur' ? ' ✦' : ''}</a>`)
        .join(' ')}</div>`
    : '';
  const tour = a.tour ? `<p class="msg-tour">🧭 <a href="#/visite/${encodeURIComponent(a.tour.id)}">Lancer la visite « ${escapeHtml(a.tour.title)} »</a></p>` : '';
  const limits = a.limits ? `<p class="msg-limits"><strong>Limites :</strong> ${escapeHtml(a.limits)}</p>` : '';
  const warnings = a.warnings?.length ? `<ul class="msg-warnings">${a.warnings.map((w) => `<li>⚠️ ${escapeHtml(w)}</li>`).join('')}</ul>` : '';
  return `
    <div class="msg-meta">
      <span class="badge ${mode.cls}"><span aria-hidden="true">${mode.icon}</span> ${mode.text}</span>
      <span class="badge conf conf-${a.confidence}">${CONF_LABELS[a.confidence] || 'Confiance faible'}</span>
      <span class="meta-small">Appels IA : ${a.aiCalls ?? 0}${a.cached ? ' (cache)' : ''}${a.latencyMs != null ? ` · ${a.latencyMs} ms` : ''}</span>
    </div>
    <div class="msg-body">${paragraphs}</div>${tour}${sources}${limits}${warnings}`;
}

function append(log, html, cls) {
  const div = document.createElement('div');
  div.className = `msg ${cls}`;
  div.innerHTML = html;
  log.appendChild(div);
  div.scrollIntoView({ block: 'end', behavior: 'smooth' });
  return div;
}

async function updateStatus() {
  const el = document.getElementById('copilot-status');
  const noAI = store.get().prefs.noAI;
  const status = noAI ? 'manuel' : await checkServer();
  const labels = {
    ia: ['IA active', 'ok'],
    degrade: ['Mode dégradé (IA non configurée)', 'warn'],
    'circuit-ouvert': ['IA en pause (erreurs)', 'warn'],
    'hors-ligne': ['Hors ligne : recherche locale', 'warn'],
    manuel: ['Mode sans IA choisi', 'info']
  };
  const [text, cls] = labels[status] || labels['hors-ligne'];
  el.textContent = text;
  el.className = `status-dot status-${cls}`;
}

export function initCopilot(context) {
  ctx = context;
  const panel = document.getElementById('copilot');
  const form = document.getElementById('copilot-form');
  const input = document.getElementById('copilot-input');
  const log = document.getElementById('copilot-log');
  const level = document.getElementById('copilot-level');
  const noAI = document.getElementById('copilot-noai');
  const count = document.getElementById('copilot-count');
  let opener = null;

  level.value = store.get().prefs.level;
  noAI.checked = store.get().prefs.noAI;

  const open = (prefill) => {
    opener = document.activeElement;
    panel.hidden = false;
    document.body.classList.add('copilot-open');
    document.querySelectorAll('[data-open-copilot]').forEach((b) => b.setAttribute('aria-expanded', 'true'));
    if (prefill) input.value = prefill;
    count.textContent = `${input.value.length} / ${MAX_QUESTION_LENGTH}`;
    input.focus();
    updateStatus();
  };
  const close = () => {
    panel.hidden = true;
    document.body.classList.remove('copilot-open');
    document.querySelectorAll('[data-open-copilot]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    opener?.focus?.();
  };

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-open-copilot]');
    if (trigger) {
      e.preventDefault();
      open(trigger.dataset.question);
      if ('autosend' in trigger.dataset && input.value.trim()) form.requestSubmit();
    }
  });
  document.getElementById('copilot-close').addEventListener('click', close);
  panel.addEventListener('keydown', (e) => e.key === 'Escape' && close());

  input.addEventListener('input', () => (count.textContent = `${input.value.length} / ${MAX_QUESTION_LENGTH}`));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  level.addEventListener('change', () => store.update((s) => (s.prefs.level = level.value)));
  noAI.addEventListener('change', () => {
    store.update((s) => (s.prefs.noAI = noAI.checked));
    updateStatus();
    announce(noAI.checked ? 'Mode sans IA activé : les réponses viennent de la recherche locale.' : 'Mode IA réactivé.');
  });
  panel.querySelectorAll('[data-example]').forEach((chip) =>
    chip.addEventListener('click', () => {
      input.value = chip.textContent.trim();
      form.requestSubmit();
    })
  );

  let busy = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const question = input.value.trim();
    if (!question || busy) return;
    busy = true;
    append(log, `<p>${escapeHtml(question)}</p>`, 'msg-user');
    input.value = '';
    count.textContent = `0 / ${MAX_QUESTION_LENGTH}`;
    const pending = append(log, '<litha-coffee-loader inline drink="espresso" title="Mnémo réfléchit…"></litha-coffee-loader>', 'msg-bot msg-pending');
    const loader = pending.querySelector('litha-coffee-loader');
    loader.configure?.({ autoClose: false, messages: ['Je consulte les fiches du musée…', 'Je vérifie mes sources…', 'Je reformule à votre niveau…'] }).start();
    form.querySelector('button[type=submit]').disabled = true;
    try {
      const answer = await ask(question, { level: level.value, noAI: noAI.checked });
      loader.stop?.();
      pending.classList.remove('msg-pending');
      pending.innerHTML = renderAnswer(answer);
      announce(`Réponse de Mnémo, ${MODE_LABELS[answer.mode]?.text || ''}, ${CONF_LABELS[answer.confidence] || ''}.`);
    } finally {
      busy = false;
      form.querySelector('button[type=submit]').disabled = false;
      input.focus();
    }
  });

  return { open, close };
}
