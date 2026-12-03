import { escapeHtml as e } from '../shared/text.js';

export { e };

export function kindBadge(ex) {
  return ex.kind === 'futur'
    ? '<span class="badge badge-future" title="Œuvre imaginée : fiction">✦ Souvenir du futur</span>'
    : '<span class="badge badge-real" title="Fait historique">● Fait historique</span>';
}

export function roomBadge(room) {
  if (!room) return '';
  return `<a class="badge badge-room" href="#/salle/${room.id}" style="--room:${room.color}"><span aria-hidden="true">${room.emoji}</span> ${e(room.name)}</a>`;
}

export function exhibitCard(ex, ctx, { visited = false, headingLevel = 3 } = {}) {
  const room = ctx.roomById.get(ex.room);
  const h = `h${headingLevel}`;
  return `
  <article class="card exhibit-card ${ex.kind === 'futur' ? 'is-future' : ''}" style="--room:${room?.color || '#888'}">
    <div class="card-top"><span class="card-emoji" aria-hidden="true">${ex.emoji}</span><span class="card-year">${ex.year}</span></div>
    <${h} class="card-title"><a href="#/oeuvre/${ex.id}" class="stretched">${e(ex.title)}</a></${h}>
    <p class="card-text">${e(ex.summary)}</p>
    <div class="card-badges">${kindBadge(ex)}${visited ? '<span class="badge badge-visited">✓ Vue</span>' : ''}</div>
  </article>`;
}

export function pageHeader({ eyebrow = '', title, intro = '' }) {
  return `<header class="page-header">
    ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}
    <h1 tabindex="-1">${title}</h1>
    ${intro ? `<p class="lead">${intro}</p>` : ''}
  </header>`;
}
