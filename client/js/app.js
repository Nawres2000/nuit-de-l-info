// Musée 2046 — application entry point.
import './../vendor/litha-coffee-loader.js';
import { route, resolve } from './router.js';
import { store } from './store.js';
import { applyPrefs, initA11yPanel, announce, stopSpeaking } from './a11y.js';
import { buildIndex } from './shared/retrieval.js';
import { initCopilot } from './copilot.js';
import * as home from './views/home.js';
import * as collection from './views/collection.js';
import * as tours from './views/tours.js';
import * as casino from './views/casino.js';
import * as copilotPage from './views/copilot-page.js';
import * as misc from './views/misc.js';

applyPrefs();

const main = document.getElementById('main');
let cleanup = null;

async function loadData(onProgress) {
  const files = ['data/exhibits.json', 'data/rooms.json', 'data/tours.json'];
  let done = 0;
  const [exhibits, rooms, toursData] = await Promise.all(
    files.map((f) =>
      fetch(f)
        .then((r) => {
          if (!r.ok) throw new Error(`${f}: ${r.status}`);
          return r.json();
        })
        .then((json) => (onProgress((++done / files.length) * 100), json))
    )
  );
  return {
    exhibits,
    rooms,
    tours: toursData.tours,
    ephemeral: toursData.ephemeral,
    secret: toursData.secret,
    exhibitById: new Map(exhibits.map((x) => [x.id, x])),
    roomById: new Map(rooms.map((r) => [r.id, r])),
    index: buildIndex(exhibits, rooms)
  };
}

function registerRoutes(ctx) {
  route('/', { title: 'Accueil', render: () => home.render(ctx), mount: (root) => home.mount(root, ctx) });
  route('/salles', { title: 'Salles', nav: '#/salles', render: () => collection.renderRooms(ctx) });
  route('/salle/:id', { title: 'Salle', nav: '#/salles', render: (p) => collection.renderRoom(ctx, p) });
  route('/oeuvre/:id', { title: 'Œuvre', nav: '#/salles', render: (p) => collection.renderExhibit(ctx, p), mount: (root, p) => collection.mountExhibit(root, ctx, p) });
  route('/frise', { title: 'Frise 2006-2046', nav: '#/frise', render: () => collection.renderTimeline(ctx), mount: (root) => collection.mountTimeline(root) });
  route('/visites', { title: 'Visites guidées', nav: '#/visites', render: () => tours.renderTours(ctx) });
  route('/visite/:id', { title: 'Visite', nav: '#/visites', render: (p) => tours.renderTour(ctx, p), mount: (root, p) => tours.mountTour(root, ctx, p) });
  route('/casino', { title: 'Casino du Temps', nav: '#/casino', render: () => casino.render(ctx), mount: (root) => casino.mount(root, ctx) });
  route('/copilote', { title: 'Comment marche notre copilote ?', nav: '#/copilote', render: () => copilotPage.render(), mount: (root) => copilotPage.mount(root) });
  route('/a-propos', { title: 'À propos', render: () => misc.renderAbout(), mount: (root) => misc.mountAbout(root) });
}

function renderRoute(isFirst = false) {
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  stopSpeaking();
  const match = resolve(location.hash);
  let html = match ? match.handler.render(match.params) : null;
  let title = match?.handler.title;
  if (html === null) {
    html = misc.renderNotFound();
    title = 'Page introuvable';
  }
  main.innerHTML = html;
  const h1 = main.querySelector('h1');
  if (h1 && match?.params?.id) title = h1.textContent.trim();
  document.title = `${title} · Musée 2046`;
  document.querySelectorAll('.nav-list a').forEach((a) => {
    if (match?.handler.nav && a.getAttribute('href') === match.handler.nav) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (match?.handler.mount) cleanup = match.handler.mount(main, match.params);
  if (!isFirst) {
    window.scrollTo(0, 0);
    (h1 || main).focus({ preventScroll: true });
    announce(`Page : ${title}`);
  }
  document.querySelector('.nav-list')?.classList.remove('open');
  document.querySelector('.nav-toggle')?.setAttribute('aria-expanded', 'false');
}

function initChrome() {
  const tokenEl = document.getElementById('token-count');
  const syncTokens = (s) => (tokenEl.textContent = s.tokens);
  syncTokens(store.get());
  store.subscribe(syncTokens);

  const toggle = document.querySelector('.nav-toggle');
  toggle.addEventListener('click', () => {
    const list = document.querySelector('.nav-list');
    const open = list.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  // Coffee break: showcase of the litha-coffee-loader component.
  document.getElementById('coffee-break').addEventListener('click', () => {
    const loader = document.getElementById('boot-loader');
    loader.configure({ title: 'Pause café', drink: 'cappuccino', brand: 'LITHA', messages: ['Les souvenirs du futur infusent…', 'Un nuage de lait, comme en 2046…', 'Presque prêt !'] });
    loader.start({ progress: 0 });
    let p = 0;
    const t = setInterval(() => {
      p += 8 + Math.random() * 10;
      loader.setProgress(p);
      if (p >= 100) clearInterval(t);
    }, 300);
    loader.on('close', () => clearInterval(t));
  });

  // Easter egg: Konami code -> Jackpot 2046.
  const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let pos = 0;
  document.addEventListener('keydown', (e) => {
    pos = e.key.toLowerCase() === code[pos].toLowerCase() ? pos + 1 : e.key === code[0] ? 1 : 0;
    if (pos === code.length) {
      pos = 0;
      jackpot();
    }
  });
}

function jackpot() {
  const first = !store.get().secretUnlocked;
  store.update((s) => {
    s.secretUnlocked = true;
    if (first) s.tokens += 7;
  });
  const div = document.createElement('div');
  div.className = 'jackpot';
  div.setAttribute('role', 'status');
  div.innerHTML = `<p><span aria-hidden="true">🎰 7️⃣7️⃣7️⃣</span> <strong>JACKPOT 2046 !</strong> ${first ? '+7 jetons et ' : ''}la salle secrète du Casino est ouverte.</p>`;
  document.body.appendChild(div);
  setTimeout(() => div.remove(), 5000);
}

async function boot() {
  const loader = document.getElementById('boot-loader');
  // Only show the coffee loader if loading is actually slow (no flash on fast networks).
  const showTimer = setTimeout(() => loader.start({ progress: 0 }), 400);
  try {
    const ctx = await loadData((p) => loader.state !== 'idle' && loader.setProgress(p));
    clearTimeout(showTimer);
    registerRoutes(ctx);
    initChrome();
    initA11yPanel();
    initCopilot(ctx);
    window.addEventListener('hashchange', () => renderRoute());
    renderRoute(true);
  } catch (err) {
    clearTimeout(showTimer);
    loader.stop();
    main.innerHTML = `<section class="not-found"><h1>Le musée n'a pas pu ouvrir</h1><p>Les collections n'ont pas pu être chargées (${String(err.message).replace(/</g, '&lt;')}). Vérifiez votre connexion et rechargez la page.</p></section>`;
  }
}

boot();
