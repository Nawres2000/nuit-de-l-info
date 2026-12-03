// "Comment marche notre copilote ?" — the transparency page.
// Data comes live from /api/copilot/info; falls back to a static description
// when the site is served without backend (offline / static hosting).
import { e, pageHeader } from './helpers.js';
import { JURY_SCENARIOS } from './home.js';

const STATIC_INFO = {
  status: 'hors-ligne',
  config: { provider: 'none', model: 'aucun (recherche locale dans le navigateur)', timeoutMs: 12000, rateLimitPerMin: 20, maxSources: 4 },
  dataSent: ['Rien : sans serveur, la question est traitée entièrement dans votre navigateur.'],
  dataNeverSent: ['Votre adresse IP ou identité', "L'historique de vos questions", 'Vos jetons, avatar ou préférences', 'Aucun cookie, aucun traceur'],
  limits: [
    'Mnémo ne connaît que les œuvres de la collection.',
    'En mode sans IA, les réponses sont des extraits de fiches, sans reformulation.',
    'Les « souvenirs du futur » sont de la fiction, signalée comme telle.'
  ],
  systemPrompt: null,
  stats: null
};

const PROVIDER_LABELS = {
  anthropic: 'Claude (Anthropic) via le SDK officiel',
  azure: 'Azure OpenAI',
  openai: 'API compatible OpenAI',
  ollama: 'Modèle local open source (Ollama)',
  none: 'Aucun : mode sans IA'
};

export function render() {
  return `${pageHeader({
    eyebrow: 'Transparence',
    title: 'Comment marche notre copilote ?',
    intro: 'Mnémo est un assistant ciblé, pas un chatbot généraliste. Voici exactement ce qu’il fait, ce qu’il envoie, combien il consomme et où il s’arrête.'
  })}
  <div id="copilot-info" class="doc"><p>Chargement des informations en direct…</p></div>`;
}

function table(rows) {
  return `<table class="data-table"><thead><tr><th scope="col">Usage</th><th scope="col">Appels IA</th><th scope="col">Pourquoi</th></tr></thead><tbody>
    ${rows.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join('')}</tbody></table>`;
}

function renderInfo(info, live) {
  const c = info.config;
  const stats = info.stats;
  return `
  <section class="card doc-section">
    <h2>1. Le besoin auquel il répond</h2>
    <p>Un musée de 40 ans d'innovations peut intimider. Mnémo répond à deux besoins concrets des visiteurs : <strong>trouver</strong> les œuvres et visites liées à leur question, et <strong>comprendre</strong> une œuvre au bon niveau (enfant, standard, expert). Il ne fait rien d'autre.</p>
  </section>

  <section class="card doc-section">
    <h2>2. Le modèle utilisé</h2>
    <dl class="kv">
      <dt>État</dt><dd>${live ? e(info.status) : 'Site servi sans backend : recherche locale uniquement'}</dd>
      <dt>Fournisseur</dt><dd>${e(PROVIDER_LABELS[c.provider] || c.provider)}</dd>
      <dt>Modèle</dt><dd><code>${e(c.model)}</code>${c.effort ? ` (effort de raisonnement : <code>${e(c.effort)}</code>, le plus sobre suffisant pour un guide)` : ''}</dd>
      <dt>Fournisseurs possibles</dt><dd>Claude (Anthropic), Azure OpenAI, toute API compatible OpenAI, ou un modèle local open source via Ollama : un simple changement de variable d'environnement côté serveur.</dd>
      <dt>Délai maximal</dt><dd>${Math.round(c.timeoutMs / 1000)} s, puis bascule automatique en mode sans IA</dd>
    </dl>
  </section>

  <section class="card doc-section">
    <h2>3. Le chemin d'une question</h2>
    <ol class="pipeline">
      <li><strong>Garde-fou</strong> (navigateur et serveur) : longueur ≤ 400 caractères, masquage des e-mails et téléphones, détection des tentatives de détournement. <em>0 appel IA.</em></li>
      <li><strong>Recherche locale</strong> (BM25 + synonymes) dans les ${'≈'}40 fiches : sélection des ${c.maxSources} plus pertinentes. <em>0 appel IA.</em></li>
      <li><strong>Décision de sobriété</strong> : aucune fiche pertinente, question piège ou réponse déjà en cache ? Pas d'appel à l'IA.</li>
      <li><strong>Un seul appel IA</strong> : le modèle reçoit la question et les fiches, avec l'ordre de ne répondre qu'à partir d'elles, en JSON.</li>
      <li><strong>Vérification</strong> : les sources inventées sont retirées ; la confiance finale est la plus prudente entre celle du modèle et celle de la recherche.</li>
      <li><strong>Secours</strong> : erreur, délai dépassé ou 3 échecs d'affilée (disjoncteur d'une minute) : réponse en mode sans IA.</li>
    </ol>
  </section>

  <section class="card doc-section">
    <h2>4. Les données envoyées</h2>
    <div class="split">
      <div><h3>Envoyé au modèle</h3><ul>${info.dataSent.map((d) => `<li>${e(d)}</li>`).join('')}</ul></div>
      <div><h3>Jamais envoyé</h3><ul>${info.dataNeverSent.map((d) => `<li>${e(d)}</li>`).join('')}</ul></div>
    </div>
    <p>🔐 <strong>Aucune clé d'API dans le navigateur</strong> : elles vivent dans les variables d'environnement du serveur, qui seul parle au fournisseur d'IA. Le navigateur ne connaît que <code>/api/copilot</code>.</p>
  </section>

  <section class="card doc-section">
    <h2>5. Nombre d'appels IA par usage</h2>
    ${table([
      ['Question sur le musée', '1', 'Un seul appel, sans historique de conversation'],
      ['Même question déjà posée', '0', 'Réponse servie depuis le cache du serveur'],
      ['Question hors collection', '0', "Aucune fiche pertinente : l'IA ne pourrait qu'inventer"],
      ['Requête piège / injection', '0', "Bloquée par le garde-fou avant l'IA"],
      ['Mode sans IA (choisi ou panne)', '0', 'Recherche locale uniquement'],
      ['Navigation, visites, frise, casino', '0', "L'IA n'est utilisée que dans Mnémo"]
    ])}
    ${stats ? `<p class="small">En direct depuis le démarrage du serveur : ${stats.questions} questions, ${stats.aiCalls} appels IA (${stats.aiCallsPerQuestion} par question), ${stats.cacheHits} réponses en cache, ${stats.degraded} en mode sans IA, ${stats.refused} refus, latence moyenne ${stats.avgLatencyMs} ms.</p>` : ''}
  </section>

  <section class="card doc-section">
    <h2>6. Limites connues</h2>
    <ul>${info.limits.map((l) => `<li>${e(l)}</li>`).join('')}</ul>
  </section>

  <section class="card doc-section">
    <h2>7. Le mode dégradé</h2>
    <p>Si l'IA est absente, lente ou en panne, ou si vous cochez <em>« Mode sans IA »</em>, Mnémo répond avec la même recherche locale et affiche les fiches les plus proches, clairement étiquetées 🛟. Hébergé sans serveur (ou hors connexion), le site entier continue de fonctionner : la recherche tourne dans votre navigateur.</p>
  </section>

  <section class="card doc-section">
    <h2>8. Trois scénarios de test pour le jury</h2>
    <ol class="scenarios">
      ${JURY_SCENARIOS.map(
        (s) => `<li><p class="scenario-title">${e(s.title)}</p><p class="scenario-q">« ${e(s.question)} »${s.level ? ` <small>(niveau : ${s.level})</small>` : ''}</p>
        <p><strong>Attendu :</strong> ${e(s.expected)}</p>
        <button type="button" class="btn btn-sm" data-open-copilot data-autosend data-question="${e(s.question)}">Tester maintenant</button></li>`
      ).join('')}
    </ol>
  </section>

  ${info.systemPrompt ? `<section class="card doc-section"><h2>9. Les consignes exactes du modèle</h2><details><summary>Afficher le prompt système</summary><pre class="prompt">${e(info.systemPrompt)}</pre></details></section>` : ''}`;
}

export async function mount(root) {
  const el = root.querySelector('#copilot-info');
  let info = STATIC_INFO;
  let live = false;
  try {
    const res = await fetch('api/copilot/info');
    if (res.ok) {
      info = await res.json();
      live = true;
    }
  } catch {
    /* static hosting */
  }
  el.innerHTML = renderInfo(info, live);
}
