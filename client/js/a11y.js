// Accessibility layer: visitor preferences, screen-reader announcements and
// text-to-speech (built into the browser, works offline, no data sent).
import { store } from './store.js';

const html = document.documentElement;

export function applyPrefs(prefs = store.get().prefs) {
  html.style.setProperty('--font-scale', String(prefs.fontScale));
  html.classList.toggle('high-contrast', prefs.contrast);
  html.classList.toggle('dyslexia', prefs.dyslexia);
  html.classList.toggle('reduce-motion', prefs.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches);
  html.dataset.theme = prefs.theme;
}

export function announce(message) {
  const region = document.getElementById('live-region');
  if (!region) return;
  region.textContent = '';
  // Small delay so screen readers notice the change.
  setTimeout(() => (region.textContent = message), 60);
}

let speaking = false;
export function speak(text, onEnd) {
  if (!('speechSynthesis' in window)) {
    announce("La lecture à voix haute n'est pas disponible sur ce navigateur.");
    return false;
  }
  speechSynthesis.cancel();
  if (speaking) {
    speaking = false;
    onEnd?.();
    return false;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fr-FR';
  u.rate = 0.95;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith('fr'));
  if (voice) u.voice = voice;
  u.onend = u.onerror = () => {
    speaking = false;
    onEnd?.();
  };
  speaking = true;
  speechSynthesis.speak(u);
  return true;
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  speaking = false;
}

export function initA11yPanel() {
  const toggle = document.getElementById('a11y-toggle');
  const panel = document.getElementById('a11y-panel');
  if (!toggle || !panel) return;

  const sync = () => {
    const p = store.get().prefs;
    panel.querySelector('[name=contrast]').checked = p.contrast;
    panel.querySelector('[name=dyslexia]').checked = p.dyslexia;
    panel.querySelector('[name=reduceMotion]').checked = p.reduceMotion;
    panel.querySelector('[name=theme]').value = p.theme;
    panel.querySelector('.font-value').textContent = `${Math.round(p.fontScale * 100)} %`;
  };

  const close = () => {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  };

  toggle.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      sync();
      panel.querySelector('button, input, select')?.focus();
    }
  });
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      close();
      toggle.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (!panel.hidden && !panel.contains(e.target) && e.target !== toggle && !toggle.contains(e.target)) close();
  });

  panel.addEventListener('change', (e) => {
    const { name, type, checked, value } = e.target;
    store.update((s) => (s.prefs[name] = type === 'checkbox' ? checked : value));
    applyPrefs();
  });
  panel.addEventListener('click', (e) => {
    const action = e.target.closest('[data-font]')?.dataset.font;
    if (!action) return;
    store.update((s) => {
      const next = action === 'reset' ? 1 : s.prefs.fontScale + (action === 'up' ? 0.1 : -0.1);
      s.prefs.fontScale = Math.min(1.6, Math.max(0.8, Math.round(next * 10) / 10));
    });
    applyPrefs();
    sync();
    announce(`Taille du texte : ${Math.round(store.get().prefs.fontScale * 100)} %`);
  });
}
