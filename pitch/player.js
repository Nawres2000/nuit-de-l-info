import { SCENES, TOTAL } from './pitch.js';

const $ = (id) => document.getElementById(id);
const strip = $('strip');
const caption = $('caption');
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

$('total').textContent = fmt(TOTAL);
strip.innerHTML = SCENES.map((s, i) => `<li class="panel" data-i="${i}"><div class="art" aria-hidden="true">${s.art}</div><p class="bubble">${s.bubble}</p></li>`).join('');
$('script').innerHTML = SCENES.map((s) => `<li><strong>${fmt(s.at)}</strong> — ${s.text}</li>`).join('');

let start = 0;
let offset = 0;
let playing = false;
let current = -1;
let raf = 0;

function speak(text) {
  if (!$('voice').checked || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fr-FR';
  u.rate = 1.02;
  const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('fr'));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

function show(i) {
  current = i;
  strip.querySelectorAll('.panel').forEach((p, k) => {
    p.classList.toggle('visible', k <= i);
    p.classList.toggle('active', k === i);
  });
  caption.textContent = SCENES[i].text;
  strip.children[i].scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  speak(SCENES[i].text);
}

function tick() {
  const t = offset + (playing ? (performance.now() - start) / 1000 : 0);
  $('elapsed').textContent = fmt(Math.min(t, TOTAL));
  $('bar').style.width = `${Math.min(100, (t / TOTAL) * 100)}%`;
  const i = SCENES.findLastIndex((s) => s.at <= t);
  if (i !== current && i >= 0) show(i);
  if (t >= TOTAL) {
    playing = false;
    $('play').textContent = '▶ Revoir';
    offset = 0;
    current = -1;
    return;
  }
  if (playing) raf = requestAnimationFrame(tick);
}

$('play').addEventListener('click', () => {
  if (playing) {
    offset += (performance.now() - start) / 1000;
    playing = false;
    cancelAnimationFrame(raf);
    speechSynthesis?.pause();
    $('play').textContent = '▶ Reprendre';
  } else {
    if (offset === 0) current = -1;
    start = performance.now();
    playing = true;
    if (speechSynthesis?.paused) speechSynthesis.resume();
    $('play').textContent = '⏸ Pause';
    tick();
  }
});
$('restart').addEventListener('click', () => {
  speechSynthesis?.cancel();
  offset = 0;
  current = -1;
  start = performance.now();
  playing = true;
  $('play').textContent = '⏸ Pause';
  tick();
});
