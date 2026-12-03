// Guided tours: list and step-by-step player (keyboard + text-to-speech).
import { e, pageHeader, kindBadge } from './helpers.js';
import { store, visit } from '../store.js';
import { announce, speak, stopSpeaking } from '../a11y.js';

export function renderTours(ctx) {
  const done = store.get().toursDone;
  return `${pageHeader({ eyebrow: 'Visites guidées', title: 'Choisissez votre parcours', intro: 'Chaque visite se suit au clavier, à la souris ou à l’écoute (lecture à voix haute intégrée).' })}
  <ul class="tours-grid">
    ${ctx.tours
      .map(
        (t) => `<li class="card tour-card">
        <span class="tour-emoji" aria-hidden="true">${t.emoji}</span>
        <h2><a class="stretched" href="#/visite/${t.id}">${e(t.title)}</a></h2>
        <p>${e(t.description)}</p>
        <p class="tour-meta">⏱ ${t.duration} min · ${t.steps.length} étapes · ${e(t.audience)}${done.includes(t.id) ? ' · <strong>✓ terminée</strong>' : ''}</p>
      </li>`
      )
      .join('')}
  </ul>`;
}

export function renderTour(ctx, { id }) {
  const tour = ctx.tours.find((t) => t.id === id);
  if (!tour) return null;
  return `<div class="tour-player" data-tour="${tour.id}">
    ${pageHeader({ eyebrow: `<a href="#/visites">Visites guidées</a> / ${tour.emoji} ${tour.duration} min`, title: e(tour.title), intro: e(tour.description) })}
    <div class="tour-progress"><span class="meter" role="progressbar" aria-label="Avancement de la visite" aria-valuemin="1" aria-valuemax="${tour.steps.length}"><span></span></span><span class="tour-step-label"></span></div>
    <section class="card tour-stage" aria-live="polite" aria-atomic="true"></section>
    <div class="tour-controls">
      <button type="button" class="btn btn-ghost" data-step="prev">← Précédent</button>
      <button type="button" class="btn btn-ghost" id="tour-speak" aria-pressed="false">🔊 Écouter</button>
      <button type="button" class="btn" data-step="next">Suivant →</button>
    </div>
    <p class="small center">Astuce : flèches ← → du clavier pour naviguer.</p>
  </div>`;
}

export function mountTour(root, ctx, { id }) {
  const tour = ctx.tours.find((t) => t.id === id);
  if (!tour) return;
  const level = tour.level || store.get().prefs.level;
  let i = 0;
  const stage = root.querySelector('.tour-stage');
  const bar = root.querySelector('.tour-progress .meter');
  const label = root.querySelector('.tour-step-label');
  const next = root.querySelector('[data-step=next]');
  const prev = root.querySelector('[data-step=prev]');
  const speakBtn = root.querySelector('#tour-speak');

  const textFor = (ex) => (level === 'enfant' ? ex.simple : level === 'expert' ? `${ex.details} ${ex.impact}` : `${ex.summary} ${ex.impact}`);

  function show() {
    stopSpeaking();
    speakBtn.setAttribute('aria-pressed', 'false');
    const ex = ctx.exhibitById.get(tour.steps[i]);
    visit(ex.id);
    stage.innerHTML = `<p class="eyebrow">Étape ${i + 1} sur ${tour.steps.length} · ${ex.year}</p>
      <h2><span aria-hidden="true">${ex.emoji}</span> ${e(ex.title)}</h2>
      <div class="card-badges">${kindBadge(ex)}</div>
      <p class="tour-text">${e(textFor(ex))}</p>
      <p><a href="#/oeuvre/${ex.id}">Voir la fiche complète</a></p>`;
    bar.setAttribute('aria-valuenow', String(i + 1));
    bar.firstElementChild.style.width = `${((i + 1) / tour.steps.length) * 100}%`;
    label.textContent = `${i + 1} / ${tour.steps.length}`;
    prev.disabled = i === 0;
    next.textContent = i === tour.steps.length - 1 ? 'Terminer la visite ✓' : 'Suivant →';
  }

  function finish() {
    const first = !store.get().toursDone.includes(tour.id);
    if (first) store.update((s) => (s.toursDone.push(tour.id), (s.tokens += 3)));
    stage.innerHTML = `<h2>🎉 Visite terminée !</h2><p>${first ? '🪙 +3 jetons de curiosité. ' : ''}Envie de hasard ? Le <a href="#/casino">Casino du Temps</a> vous propose votre prochaine salle.</p>
      <p><a class="btn" href="#/visites">Choisir une autre visite</a></p>`;
    announce('Visite terminée.');
    next.disabled = true;
  }

  next.addEventListener('click', () => (i < tour.steps.length - 1 ? (i++, show()) : finish()));
  prev.addEventListener('click', () => i > 0 && (i--, show(), (next.disabled = false)));
  speakBtn.addEventListener('click', () => {
    const ex = ctx.exhibitById.get(tour.steps[i]);
    const on = speak(`${ex.title}. ${textFor(ex)}`, () => speakBtn.setAttribute('aria-pressed', 'false'));
    speakBtn.setAttribute('aria-pressed', String(on));
  });
  const onKey = (ev) => {
    if (ev.target.closest('input, textarea, select')) return;
    if (ev.key === 'ArrowRight' && !next.disabled) next.click();
    if (ev.key === 'ArrowLeft' && !prev.disabled) prev.click();
  };
  document.addEventListener('keydown', onKey);
  show();
  return () => {
    document.removeEventListener('keydown', onKey);
    stopSpeaking();
  };
}
