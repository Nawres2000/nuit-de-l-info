// About / accessibility statement and the themed 404.
import { pageHeader } from './helpers.js';
import { store } from '../store.js';

export function renderAbout() {
  return `${pageHeader({ eyebrow: 'À propos', title: 'Un musée ouvert à toutes et tous', intro: 'Accessible, sobre, transparent : nos engagements.' })}
  <div class="doc">
    <section class="card doc-section">
      <h2>Accessibilité</h2>
      <ul>
        <li>Navigation complète au clavier, liens d'évitement, focus toujours visible.</li>
        <li>Structure sémantique (titres, régions, listes) et annonces vocales pour les lecteurs d'écran.</li>
        <li>Réglages ♿ : taille du texte, contraste renforcé, espacements de lecture, réduction des animations, thème jour/nuit.</li>
        <li>Chaque œuvre propose une version « facile à lire » et une lecture à voix haute (synthèse vocale du navigateur, hors ligne).</li>
        <li>Mnémo adapte ses explications : enfant, standard ou expert.</li>
        <li>Respect de <code>prefers-reduced-motion</code> et du mode contraste élevé du système.</li>
      </ul>
    </section>
    <section class="card doc-section">
      <h2>Sobriété</h2>
      <ul>
        <li>Aucun framework, aucune police ni image externe : quelques dizaines de kilo-octets compressés.</li>
        <li>L'IA n'est appelée que si elle apporte quelque chose (cache, garde-fous, pas d'appel hors sujet).</li>
        <li>Une image Docker « scratch » de quelques centaines de kilo-octets sert tout le musée hors ligne.</li>
      </ul>
    </section>
    <section class="card doc-section">
      <h2>Vos données</h2>
      <p>Vos jetons, œuvres vues, avatar et réglages sont stockés <strong>uniquement dans votre navigateur</strong> (localStorage). Aucun cookie, aucun traceur.</p>
      <button type="button" class="btn btn-ghost" id="reset-data">Effacer mes données locales</button>
    </section>
    <section class="card doc-section">
      <h2>Fiction et réalité</h2>
      <p>Les œuvres de 2006 à 2026 relatent des faits réels. Celles de 2027 à 2046 sont des <strong>souvenirs du futur</strong> imaginés pour la Nuit de l'Info 2026, toujours signalés par ✦.</p>
    </section>
  </div>`;
}

export function mountAbout(root) {
  root.querySelector('#reset-data').addEventListener('click', () => {
    if (confirm('Effacer vos jetons, œuvres vues et réglages ?')) store.reset();
  });
}

export function renderNotFound() {
  return `<section class="not-found">
    <div class="slot" aria-hidden="true"><span>4</span><span>🍒</span><span>4</span></div>
    <h1 tabindex="-1">Rien ne va plus !</h1>
    <p class="lead">Cette page s'est perdue quelque part entre 2026 et 2046. La machine à sous du temps n'a aligné qu'un 404.</p>
    <p><a class="btn" href="#/">Retour à l'accueil</a> <a class="btn btn-ghost" href="#/casino">Retenter sa chance au casino</a></p>
  </section>`;
}
