// Rooms, room detail, exhibit detail and timeline views.
import { e, exhibitCard, kindBadge, roomBadge, pageHeader } from './helpers.js';
import { store, visit } from '../store.js';
import { announce, speak, stopSpeaking } from '../a11y.js';
import { update as banditUpdate } from '../casino/bandit.js';

export function renderRooms(ctx) {
  return `${pageHeader({ eyebrow: 'Plan du musée', title: 'Les salles thématiques', intro: 'Six salles, quarante ans de réussites humaines. Les œuvres marquées ✦ sont des souvenirs du futur.' })}
  <ul class="rooms-grid">
    ${ctx.rooms
      .map((r) => {
        const items = ctx.exhibits.filter((x) => x.room === r.id);
        return `<li class="room-tile" style="--room:${r.color}">
          <a href="#/salle/${r.id}" class="stretched"><span class="room-emoji" aria-hidden="true">${r.emoji}</span><span class="room-name">${e(r.name)}</span></a>
          <p>${e(r.description)}</p>
          <p class="room-count">${items.filter((x) => x.kind === 'histoire').length} faits historiques · ${items.filter((x) => x.kind === 'futur').length} souvenirs du futur</p></li>`;
      })
      .join('')}
  </ul>`;
}

export function renderRoom(ctx, { id }) {
  const room = ctx.roomById.get(id);
  if (!room) return null;
  const { visited } = store.get();
  const items = ctx.exhibits.filter((x) => x.room === id).sort((a, b) => a.year - b.year);
  return `<div class="room-banner" style="--room:${room.color}">
    ${pageHeader({ eyebrow: `<a href="#/salles">Salles</a> / ${e(room.name)}`, title: `<span aria-hidden="true">${room.emoji}</span> ${e(room.name)}`, intro: e(room.description) })}
  </div>
  <div class="cards-grid">${items.map((x) => exhibitCard(x, ctx, { visited: visited.includes(x.id), headingLevel: 2 })).join('')}</div>
  <p class="center"><button class="btn btn-ghost" data-open-copilot data-question="Quelles sont les œuvres de la salle ${e(room.name)} ?">🧭 Demander à Mnémo de me guider dans cette salle</button></p>`;
}

export function renderExhibit(ctx, { id }) {
  const ex = ctx.exhibitById.get(id);
  if (!ex) return null;
  const room = ctx.roomById.get(ex.room);
  const sorted = [...ctx.exhibits].sort((a, b) => a.year - b.year);
  const i = sorted.findIndex((x) => x.id === id);
  const prev = sorted[i - 1];
  const next = sorted[i + 1];
  const liked = store.get().liked.includes(id);
  return `
  <article class="exhibit ${ex.kind === 'futur' ? 'is-future' : ''}" style="--room:${room.color}">
    <nav class="breadcrumb" aria-label="Fil d'Ariane"><a href="#/salles">Salles</a> / <a href="#/salle/${room.id}">${e(room.name)}</a></nav>
    <div class="exhibit-hero">
      <div class="exhibit-art" aria-hidden="true"><span>${ex.emoji}</span><span class="exhibit-year-big">${ex.year}</span></div>
      <div>
        <div class="card-badges">${kindBadge(ex)} ${roomBadge(room)}</div>
        <h1 tabindex="-1">${e(ex.title)}</h1>
        <p class="lead">${e(ex.summary)}</p>
        <p class="who"><strong>Qui ?</strong> ${e(ex.who)}</p>
      </div>
    </div>
    ${ex.kind === 'futur' ? '<p class="notice notice-future">✦ Cette œuvre est un <strong>souvenir du futur</strong> : une fiction imaginée pour ce musée, inspirée de recherches réelles quand c’est précisé. Ce n’est pas un fait.</p>' : ''}
    <div class="exhibit-body">
      <section class="card plaque"><h2>L'histoire</h2><p>${e(ex.details)}</p></section>
      <section class="card plaque"><h2>Pourquoi ça compte</h2><p>${e(ex.impact)}</p></section>
      <section class="card plaque plaque-simple"><h2>En facile à lire</h2><p>${e(ex.simple)}</p></section>
    </div>
    <div class="exhibit-actions">
      <button type="button" class="btn" id="read-aloud" aria-pressed="false">🔊 Écouter la fiche</button>
      <button type="button" class="btn btn-ghost" data-open-copilot data-autosend data-question="Explique-moi « ${e(ex.title)} »">🧭 Mnémo, explique-moi</button>
      <div class="feedback" role="group" aria-label="Votre avis (aide la Roue du Temps à vous connaître)">
        <button type="button" class="btn btn-sm ${liked ? 'is-on' : ''}" data-feedback="like" aria-pressed="${liked}">👍 J'aime</button>
        <button type="button" class="btn btn-sm" data-feedback="meh">😐 Bof</button>
      </div>
    </div>
    <p class="reward" id="reward" aria-live="polite"></p>
    <nav class="prev-next" aria-label="Œuvres voisines dans le temps">
      ${prev ? `<a href="#/oeuvre/${prev.id}" rel="prev">← ${prev.year} · ${e(prev.title)}</a>` : '<span></span>'}
      ${next ? `<a href="#/oeuvre/${next.id}" rel="next">${next.year} · ${e(next.title)} →</a>` : '<span></span>'}
    </nav>
  </article>`;
}

export function mountExhibit(root, ctx, { id }) {
  const ex = ctx.exhibitById.get(id);
  if (!ex) return;
  if (visit(id)) root.querySelector('#reward').textContent = '🪙 +1 jeton de curiosité pour cette nouvelle découverte !';
  const btn = root.querySelector('#read-aloud');
  btn.addEventListener('click', () => {
    const on = speak(`${ex.title}. ${ex.year}. ${ex.kind === 'futur' ? 'Souvenir du futur, fiction.' : ''} ${ex.summary} ${ex.details} ${ex.impact}`, () => {
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = '🔊 Écouter la fiche';
    });
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '⏹ Arrêter la lecture' : '🔊 Écouter la fiche';
  });
  root.querySelectorAll('[data-feedback]').forEach((b) =>
    b.addEventListener('click', () => {
      const like = b.dataset.feedback === 'like';
      store.update((s) => {
        s.bandit = banditUpdate(s.bandit, ex.room, like);
        if (like && !s.liked.includes(id)) s.liked.push(id);
        if (!like) s.liked = s.liked.filter((x) => x !== id);
      });
      root.querySelector('[data-feedback=like]').setAttribute('aria-pressed', String(like));
      root.querySelector('[data-feedback=like]').classList.toggle('is-on', like);
      announce(like ? 'Merci ! La Roue du Temps vous proposera plus souvent cette salle.' : 'Noté : la Roue du Temps explorera d’autres salles.');
    })
  );
  return () => stopSpeaking();
}

export function renderTimeline(ctx) {
  const sorted = [...ctx.exhibits].sort((a, b) => a.year - b.year);
  const { visited } = store.get();
  let nowInserted = false;
  const items = sorted
    .map((ex) => {
      let marker = '';
      if (!nowInserted && ex.year > 2026) {
        nowInserted = true;
        marker = '<li class="tl-now" aria-label="Aujourd’hui, 2026"><span>Vous êtes ici · 2026</span></li>';
      }
      const room = ctx.roomById.get(ex.room);
      return `${marker}<li class="tl-item ${ex.kind === 'futur' ? 'is-future' : ''}" data-room="${ex.room}" data-kind="${ex.kind}" style="--room:${room.color}">
        <span class="tl-year">${ex.year}</span>
        <a class="tl-card" href="#/oeuvre/${ex.id}"><span aria-hidden="true">${ex.emoji}</span> <strong>${e(ex.title)}</strong>
        <span class="tl-meta">${e(room.name)} · ${ex.kind === 'futur' ? '✦ souvenir du futur' : 'fait historique'}${visited.includes(ex.id) ? ' · ✓ vue' : ''}</span></a></li>`;
    })
    .join('');
  return `${pageHeader({ eyebrow: '40 ans en un regard', title: 'La frise du temps', intro: 'De 2006 à 2046. Filtrez par salle ou par type ; la ligne « Vous êtes ici » sépare l’histoire des souvenirs du futur.' })}
  <form class="filters card" aria-label="Filtres de la frise">
    <fieldset><legend>Salles</legend>
      ${ctx.rooms.map((r) => `<label class="filter-chip" style="--room:${r.color}"><input type="checkbox" name="room" value="${r.id}" checked> ${r.emoji} ${e(r.name)}</label>`).join('')}
    </fieldset>
    <fieldset><legend>Type</legend>
      <label class="filter-chip"><input type="checkbox" name="kind" value="histoire" checked> ● Faits historiques</label>
      <label class="filter-chip"><input type="checkbox" name="kind" value="futur" checked> ✦ Souvenirs du futur</label>
    </fieldset>
    <p class="filter-count" aria-live="polite"></p>
  </form>
  <ol class="timeline">${items}</ol>`;
}

export function mountTimeline(root) {
  const form = root.querySelector('.filters');
  const apply = () => {
    const rooms = new Set([...form.querySelectorAll('[name=room]:checked')].map((i) => i.value));
    const kinds = new Set([...form.querySelectorAll('[name=kind]:checked')].map((i) => i.value));
    let n = 0;
    root.querySelectorAll('.tl-item').forEach((li) => {
      const show = rooms.has(li.dataset.room) && kinds.has(li.dataset.kind);
      li.hidden = !show;
      if (show) n++;
    });
    form.querySelector('.filter-count').textContent = `${n} œuvre${n > 1 ? 's' : ''} affichée${n > 1 ? 's' : ''}`;
  };
  form.addEventListener('change', apply);
  apply();
}
