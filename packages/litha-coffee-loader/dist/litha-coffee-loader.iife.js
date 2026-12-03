(function (global) {
'use strict';
/*!
 * litha-coffee-loader — Faites couler le café, pas les performances !
 * A framework-agnostic, accessible coffee-machine loader (Web Component).
 * MIT License.
 */

// ---------------------------------------------------------------------------
// Pure logic (no DOM): exported for tests and advanced usage.
// ---------------------------------------------------------------------------

const DRINKS = {
  espresso: { label: 'Espresso', cupHeight: 34, cupWidth: 44, foam: false },
  lungo: { label: 'Café long', cupHeight: 54, cupWidth: 48, foam: false },
  cappuccino: { label: 'Cappuccino', cupHeight: 50, cupWidth: 56, foam: true }
};

const DEFAULT_MESSAGES = [
  'Chauffe de l’eau à 92 °C…',
  'Mouture des grains fraîchement torréfiés…',
  'Tassage avec amour…',
  'Extraction de la crème de la crème…',
  'Les octets infusent doucement…',
  'Presque prêt, ne secouez pas la tasse…'
];

const DEFAULT_COLORS = {
  machine: '#2d2a28', // anthracite
  accent: '#c8742c', // copper
  coffee: '#5b3a1e',
  crema: '#c9a06a',
  cup: '#fbf7f2',
  background: '#fffaf3',
  text: '#2d2a28'
};

const DEFAULTS = {
  drink: 'espresso',
  title: 'Préparation de votre café',
  doneTitle: 'Votre café est prêt !',
  closeLabel: 'Déguster ☕',
  brand: 'LITHA',
  messages: DEFAULT_MESSAGES,
  messageInterval: 2600,
  autoClose: 1800, // ms after done(); false to keep the window open
  dismissible: true, // Escape key / close button
  inline: false, // render inside a container instead of a modal popup
  sound: false, // ambient sound, off by default
  steam: true,
  colors: DEFAULT_COLORS
};

function clampProgress(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
}

/** Indeterminate mode: approach 90% asymptotically, never reaching it. */
function nextIndeterminate(progress, rate = 0.035) {
  return Math.min(90, progress + (90 - progress) * rate);
}

function mergeOptions(options = {}) {
  const drink = DRINKS[options.drink] ? options.drink : DEFAULTS.drink;
  const messages = Array.isArray(options.messages) && options.messages.length ? options.messages.map(String) : DEFAULTS.messages;
  return { ...DEFAULTS, ...options, drink, messages, colors: { ...DEFAULT_COLORS, ...(options.colors || {}) } };
}

/** Milestones announced to screen readers (avoid flooding the live region). */
function milestone(previous, next) {
  for (const m of [25, 50, 75]) if (previous < m && next >= m) return m;
  return null;
}

function cupPath(drink) {
  const { cupHeight: h, cupWidth: w } = DRINKS[drink] || DRINKS.espresso;
  const bottom = 200;
  const top = bottom - h;
  const cx = 95;
  const inset = Math.round(w * 0.14);
  return {
    top,
    bottom,
    body: `M${cx - w / 2} ${top} L${cx + w / 2} ${top} L${cx + w / 2 - inset} ${bottom} L${cx - w / 2 + inset} ${bottom} Z`,
    handle: `M${cx + w / 2 - 2} ${top + 8} q16 2 12 ${Math.round(h / 2)} q-3 8 -15 6`
  };
}

// ---------------------------------------------------------------------------
// Web Component
// ---------------------------------------------------------------------------

const Base = typeof HTMLElement !== 'undefined' ? HTMLElement : class {};
const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STYLE = `
:host { --lcl-machine: ${DEFAULT_COLORS.machine}; --lcl-accent: ${DEFAULT_COLORS.accent}; --lcl-coffee: ${DEFAULT_COLORS.coffee};
  --lcl-crema: ${DEFAULT_COLORS.crema}; --lcl-cup: ${DEFAULT_COLORS.cup}; --lcl-bg: ${DEFAULT_COLORS.background}; --lcl-text: ${DEFAULT_COLORS.text};
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
:host([hidden]) { display: none; }
.backdrop { position: fixed; inset: 0; z-index: 2147483000; display: grid; place-items: center; background: rgb(20 14 10 / .55);
  animation: lcl-fade .25s ease-out; }
.inline { position: static; background: none; animation: none; display: block; }
.dialog { background: var(--lcl-bg); color: var(--lcl-text); border-radius: 20px; padding: 20px 24px 18px; width: min(92vw, 340px);
  box-shadow: 0 20px 60px rgb(0 0 0 / .35); text-align: center; outline: none; animation: lcl-pop .3s cubic-bezier(.2,.9,.3,1.2); }
.inline .dialog { box-shadow: none; animation: none; width: 100%; max-width: 340px; margin: 0 auto; padding: 8px; background: transparent; }
h2 { font-size: 1.1rem; margin: 0 0 6px; }
svg { width: 180px; height: 200px; display: block; margin: 0 auto; }
.inline svg { width: 120px; height: 134px; }
.bar { height: 10px; border-radius: 99px; background: color-mix(in srgb, var(--lcl-crema) 30%, transparent); overflow: hidden; margin: 8px 0 6px; }
.bar > span { display: block; height: 100%; width: 0; background: linear-gradient(90deg, var(--lcl-coffee), var(--lcl-accent)); transition: width .35s ease; }
.message { min-height: 2.6em; margin: 6px 0 2px; font-size: .95rem; }
.percent { font-variant-numeric: tabular-nums; font-weight: 700; margin: 0; font-size: .9rem; opacity: .8; }
.actions { display: flex; gap: 8px; justify-content: center; margin-top: 10px; flex-wrap: wrap; }
button { font: inherit; border: 2px solid var(--lcl-machine); background: transparent; color: var(--lcl-text); border-radius: 999px;
  padding: 6px 14px; cursor: pointer; min-height: 40px; }
button.primary { background: var(--lcl-machine); color: var(--lcl-bg); }
button:focus-visible { outline: 3px solid var(--lcl-accent); outline-offset: 2px; }
.stream { stroke: var(--lcl-coffee); stroke-width: 4; stroke-linecap: round; stroke-dasharray: 7 5; animation: lcl-pour .45s linear infinite; opacity: 0; transition: opacity .2s; }
.pouring .stream { opacity: 1; }
.steam path { fill: none; stroke: color-mix(in srgb, var(--lcl-text) 35%, transparent); stroke-width: 3; stroke-linecap: round; opacity: 0; }
.done .steam path { animation: lcl-steam 2.2s ease-in-out infinite; }
.done .steam path:nth-child(2) { animation-delay: .5s; } .done .steam path:nth-child(3) { animation-delay: 1s; }
.liquid { transition: y .35s ease, height .35s ease; }
.led { fill: var(--lcl-accent); }
.pouring .led { animation: lcl-blink 1s steps(2) infinite; }
@keyframes lcl-pour { to { stroke-dashoffset: -12; } }
@keyframes lcl-steam { 0% { opacity: 0; transform: translateY(6px); } 40% { opacity: .9; } 100% { opacity: 0; transform: translateY(-14px); } }
@keyframes lcl-blink { 50% { opacity: .25; } }
@keyframes lcl-fade { from { opacity: 0; } }
@keyframes lcl-pop { from { transform: scale(.9); opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
  .pouring .stream { stroke-dasharray: none; }
  .done .steam path { opacity: .6; }
}
@media (forced-colors: active) { .bar > span { background: Highlight; } .stream { stroke: CanvasText; } }
`;

class LithaCoffeeLoader extends Base {
  static get observedAttributes() {
    return ['drink', 'progress', 'title', 'inline', 'brand'];
  }

  constructor() {
    super();
    this._options = mergeOptions(this._optionsFromAttributes());
    this._progress = 0;
    this._state = 'idle'; // idle | pouring | done
    this._determinate = false;
    this._timers = [];
    this._messageIndex = 0;
    this._listeners = {};
    this._audio = null;
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    // Attributes cannot be set in the constructor of a custom element.
    if (this._state === 'idle') this.hidden = true;
  }

  _optionsFromAttributes() {
    if (typeof this.getAttribute !== 'function') return {};
    const o = {};
    if (this.getAttribute('drink')) o.drink = this.getAttribute('drink');
    if (this.getAttribute('title')) o.title = this.getAttribute('title');
    if (this.getAttribute('brand')) o.brand = this.getAttribute('brand');
    if (this.hasAttribute('inline')) o.inline = true;
    return o;
  }

  attributeChangedCallback(name, _old, value) {
    if (name === 'progress' && value !== null) return this.setProgress(value);
    this._options = mergeOptions({ ...this._options, ...this._optionsFromAttributes() });
    if (this._state !== 'idle') this._render();
  }

  disconnectedCallback() {
    this._clearTimers();
  }

  /** Update options at runtime (colors, messages, drink...). */
  configure(options = {}) {
    this._options = mergeOptions({ ...this._options, ...options, colors: { ...this._options.colors, ...(options.colors || {}) } });
    if (this._state !== 'idle') this._render();
    return this;
  }

  get progress() {
    return this._progress;
  }

  get state() {
    return this._state;
  }

  /**
   * Start pouring. Pass { progress: number } or call setProgress() later for
   * a determinate loader; otherwise it runs in indeterminate mode.
   */
  start(options = {}) {
    if (Object.keys(options).length) this.configure(options);
    this._clearTimers();
    this._previousFocus = typeof document !== 'undefined' ? document.activeElement : null;
    this._progress = 0;
    this._determinate = options.progress !== undefined;
    this._state = 'pouring';
    this._messageIndex = 0;
    this.hidden = false;
    this._render();
    if (this._determinate) this.setProgress(options.progress);
    else this._every(prefersReducedMotion() ? 600 : 120, () => this._applyProgress(nextIndeterminate(this._progress, prefersReducedMotion() ? 0.12 : 0.035)));
    this._every(this._options.messageInterval, () => this._rotateMessage());
    if (!this._options.inline) queueMicrotask(() => this._$('.dialog')?.focus());
    if (this._options.sound) this._playPour();
    this._emit('start');
    return this;
  }

  /** Switch to determinate mode and set progress (0-100). */
  setProgress(value) {
    if (this._state === 'idle') this.start({ progress: value });
    if (!this._determinate) {
      this._determinate = true;
      this._clearTimers();
      this._every(this._options.messageInterval, () => this._rotateMessage());
    }
    const p = clampProgress(value);
    this._applyProgress(p);
    if (p >= 100) this.done();
    return this;
  }

  /** Loading finished: the cup is full and the coffee is ready to taste. */
  done() {
    if (this._state !== 'pouring') return this;
    this._clearTimers();
    this._state = 'done';
    this._applyProgress(100);
    const root = this._$('.root');
    root?.classList.remove('pouring');
    root?.classList.add('done');
    this._$('h2').textContent = this._options.doneTitle;
    this._setMessage(`${DRINKS[this._options.drink].label} prêt. Bonne dégustation !`, true);
    const close = this._$('.close');
    if (close) {
      close.hidden = false;
      if (!this._options.inline) close.focus();
    }
    if (this._options.sound) this._playDing();
    this._emit('ready');
    if (this._options.autoClose !== false) this._timers.push(setTimeout(() => this.stop(), Number(this._options.autoClose)));
    return this;
  }

  /** Hide the loader immediately. */
  stop() {
    if (this._state === 'idle') return this;
    this._clearTimers();
    this._state = 'idle';
    this.hidden = true;
    this.shadowRoot.innerHTML = '';
    this._stopAudio();
    if (this._previousFocus && typeof this._previousFocus.focus === 'function' && !this._options.inline) this._previousFocus.focus();
    this._emit('close');
    return this;
  }

  /** Subscribe to 'start' | 'progress' | 'ready' | 'close'. Returns an unsubscribe function. */
  on(event, callback) {
    (this._listeners[event] ||= new Set()).add(callback);
    return () => this._listeners[event].delete(callback);
  }

  // ---- internals ----------------------------------------------------------

  _emit(event, detail = {}) {
    for (const cb of this._listeners[event] || []) cb({ ...detail, progress: this._progress });
    if (typeof CustomEvent !== 'undefined' && typeof this.dispatchEvent === 'function') {
      this.dispatchEvent(new CustomEvent(`coffee-${event}`, { detail: { ...detail, progress: this._progress }, bubbles: true, composed: true }));
    }
  }

  _every(ms, fn) {
    this._timers.push(setInterval(fn, ms));
  }

  _clearTimers() {
    for (const t of this._timers) {
      clearInterval(t);
      clearTimeout(t);
    }
    this._timers = [];
  }

  _$(selector) {
    return this.shadowRoot?.querySelector(selector);
  }

  _rotateMessage() {
    this._messageIndex = (this._messageIndex + 1) % this._options.messages.length;
    this._setMessage(this._options.messages[this._messageIndex], false);
  }

  _setMessage(text, announce) {
    const el = this._$('.message');
    if (!el) return;
    // Only important messages go to the polite live region.
    el.setAttribute('aria-live', announce ? 'polite' : 'off');
    el.textContent = text;
  }

  _applyProgress(value) {
    const previous = this._progress;
    this._progress = clampProgress(value);
    const { top, bottom } = cupPath(this._options.drink);
    const level = bottom - ((bottom - top - 3) * this._progress) / 100;
    const liquid = this._$('.liquid');
    if (liquid) {
      liquid.setAttribute('y', level.toFixed(1));
      liquid.setAttribute('height', (bottom - level).toFixed(1));
    }
    const foam = this._$('.foam');
    if (foam) {
      foam.setAttribute('y', (level - 1).toFixed(1));
      foam.style.opacity = this._progress > 55 ? '1' : '0';
    }
    const stream = this._$('.stream');
    if (stream) stream.setAttribute('y2', level.toFixed(1));
    const bar = this._$('.bar');
    if (bar) {
      if (this._determinate || this._state === 'done') bar.setAttribute('aria-valuenow', String(Math.round(this._progress)));
      else bar.removeAttribute('aria-valuenow');
      bar.setAttribute('aria-valuetext', this._determinate || this._state === 'done' ? `${Math.round(this._progress)} %` : 'Préparation en cours');
      this._$('.bar > span').style.width = `${this._progress}%`;
    }
    const pct = this._$('.percent');
    if (pct) pct.textContent = this._determinate || this._state === 'done' ? `${Math.round(this._progress)} %` : '';
    const m = this._determinate ? milestone(previous, this._progress) : null;
    if (m) this._setMessage(`Tasse remplie à ${m} %. ${this._options.messages[this._messageIndex]}`, true);
    this._emit('progress');
  }

  _render() {
    const o = this._options;
    const c = o.colors;
    const cup = cupPath(o.drink);
    const vars = `--lcl-machine:${c.machine};--lcl-accent:${c.accent};--lcl-coffee:${c.coffee};--lcl-crema:${c.crema};--lcl-cup:${c.cup};--lcl-bg:${c.background};--lcl-text:${c.text}`;
    const modal = !o.inline;
    this.shadowRoot.innerHTML = `
      <style>${STYLE}</style>
      <div class="root ${modal ? 'backdrop' : 'inline'} ${this._state}" style="${vars}" part="root">
        <div class="dialog" part="dialog" ${modal ? 'role="dialog" aria-modal="true" aria-labelledby="lcl-title" aria-describedby="lcl-msg" tabindex="-1"' : 'role="group" aria-labelledby="lcl-title"'}>
          <h2 id="lcl-title" part="title">${esc(this._state === 'done' ? o.doneTitle : o.title)}</h2>
          <svg viewBox="0 0 200 230" aria-hidden="true" focusable="false">
            <defs><clipPath id="lcl-cup"><path d="${cup.body}"/></clipPath></defs>
            <rect x="24" y="8" width="152" height="54" rx="14" fill="var(--lcl-machine)"/>
            <rect x="40" y="22" width="56" height="20" rx="5" fill="var(--lcl-bg)" opacity=".92"/>
            <text x="68" y="36.5" font-size="11" font-weight="800" text-anchor="middle" fill="var(--lcl-machine)" font-family="system-ui,sans-serif" letter-spacing="1.5">${esc(o.brand).slice(0, 10)}</text>
            <circle class="led" cx="150" cy="32" r="6"/>
            <circle cx="126" cy="32" r="6" fill="var(--lcl-bg)" opacity=".5"/>
            <rect x="140" y="62" width="36" height="150" rx="6" fill="var(--lcl-machine)"/>
            <rect x="68" y="62" width="54" height="14" rx="4" fill="var(--lcl-accent)"/>
            <rect x="86" y="76" width="18" height="10" rx="2" fill="var(--lcl-machine)"/>
            <line class="stream" x1="95" y1="86" x2="95" y2="${cup.bottom}"/>
            <g class="steam" transform="translate(0 ${cup.top - 172})">
              <path d="M84 165 q-6 -8 0 -16 q6 -8 0 -16"/><path d="M95 163 q-6 -8 0 -16 q6 -8 0 -16"/><path d="M106 165 q-6 -8 0 -16 q6 -8 0 -16"/>
            </g>
            <path d="${cup.handle}" fill="none" stroke="var(--lcl-cup)" stroke-width="5"/>
            <path d="${cup.body}" fill="var(--lcl-cup)"/>
            <g clip-path="url(#lcl-cup)">
              <rect class="liquid" x="40" y="${cup.bottom}" width="110" height="0" fill="var(--lcl-coffee)"/>
              ${DRINKS[o.drink].foam ? `<rect class="foam" x="40" y="${cup.bottom}" width="110" height="9" fill="var(--lcl-cup)" style="opacity:0;transition:opacity .4s"/>` : `<rect class="foam" x="40" y="${cup.bottom}" width="110" height="3" fill="var(--lcl-crema)" style="opacity:0"/>`}
            </g>
            <path d="${cup.body}" fill="none" stroke="var(--lcl-machine)" stroke-opacity=".25" stroke-width="1.5"/>
            <rect x="24" y="${cup.bottom + 2}" width="152" height="16" rx="6" fill="var(--lcl-machine)"/>
          </svg>
          <div class="bar" role="progressbar" aria-label="Remplissage de la tasse" aria-valuemin="0" aria-valuemax="100" part="progress"><span></span></div>
          <p class="percent" aria-hidden="true"></p>
          <p class="message" id="lcl-msg" aria-live="polite">${esc(o.messages[0])}</p>
          <div class="actions">
            <button type="button" class="sound" aria-pressed="${o.sound}">${o.sound ? '🔊 Son activé' : '🔇 Son coupé'}</button>
            <button type="button" class="close primary" ${this._state === 'done' ? '' : 'hidden'}>${esc(o.closeLabel)}</button>
          </div>
        </div>
      </div>`;
    const root = this._$('.root');
    if (this._state === 'pouring') root.classList.add('pouring');
    this._$('.close').addEventListener('click', () => this.stop());
    this._$('.sound').addEventListener('click', (e) => this._toggleSound(e.currentTarget));
    if (modal) {
      root.addEventListener('keydown', (e) => this._onKeydown(e));
      root.addEventListener('click', (e) => {
        if (e.target === root && this._state === 'done') this.stop();
      });
    }
    this._applyProgress(this._progress);
  }

  _onKeydown(e) {
    if (e.key === 'Escape' && this._options.dismissible) {
      e.preventDefault();
      this.stop();
      return;
    }
    if (e.key === 'Tab') {
      // Focus trap inside the modal.
      const focusables = [...this.shadowRoot.querySelectorAll('button:not([hidden])')];
      if (!focusables.length) return e.preventDefault();
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = this.shadowRoot.activeElement;
      if (e.shiftKey && (active === first || !focusables.includes(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  // ---- optional sound (Web Audio, generated: no audio file to download) ----

  _toggleSound(button) {
    this._options.sound = !this._options.sound;
    button.setAttribute('aria-pressed', String(this._options.sound));
    button.textContent = this._options.sound ? '🔊 Son activé' : '🔇 Son coupé';
    if (this._options.sound && this._state === 'pouring') this._playPour();
    else this._stopAudio();
  }

  _ctx() {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    this._audioCtx ||= new AC();
    return this._audioCtx;
  }

  _playPour() {
    const ctx = this._ctx();
    if (!ctx) return;
    this._stopAudio();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // brown noise: soft pouring
      data[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0.08;
    src.connect(gain).connect(ctx.destination);
    src.start();
    this._audio = src;
  }

  _playDing() {
    const ctx = this._ctx();
    if (!ctx) return;
    this._stopAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.8);
  }

  _stopAudio() {
    try {
      this._audio?.stop();
    } catch {
      /* already stopped */
    }
    this._audio = null;
  }
}

/** Register the custom element (idempotent). */
function defineCoffeeLoader(tagName = 'litha-coffee-loader') {
  if (typeof customElements !== 'undefined' && !customElements.get(tagName)) customElements.define(tagName, LithaCoffeeLoader);
  return tagName;
}

/**
 * Imperative helper: creates (or reuses) a loader element and returns it.
 * const loader = createCoffeeLoader({ drink: 'cappuccino' }); loader.start(); ... loader.done();
 */
function createCoffeeLoader(options = {}, container) {
  if (typeof document === 'undefined') throw new Error('createCoffeeLoader requires a browser environment');
  const tag = defineCoffeeLoader();
  const el = document.createElement(tag);
  if (options.inline) el.setAttribute('inline', '');
  (container || document.body).appendChild(el);
  el.configure(options);
  return el;
}

/** Wrap a promise: shows the loader while it is pending. */
async function withCoffee(promiseOrFn, options = {}) {
  const loader = createCoffeeLoader(options, options.container);
  loader.on('close', () => loader.remove());
  loader.start();
  try {
    const result = await (typeof promiseOrFn === 'function' ? promiseOrFn((p) => loader.setProgress(p)) : promiseOrFn);
    loader.done();
    return result;
  } catch (err) {
    loader.stop();
    throw err;
  }
}

defineCoffeeLoader();

global.LithaCoffee = { DRINKS, DEFAULT_MESSAGES, DEFAULT_COLORS, DEFAULTS, clampProgress, nextIndeterminate, mergeOptions, milestone, cupPath, LithaCoffeeLoader, defineCoffeeLoader, createCoffeeLoader, withCoffee };
})(typeof window !== 'undefined' ? window : globalThis);
