// Le Casino du Temps — casino mechanics turned into discovery tools.
// No real money: tokens are earned by exploring and cannot be bought.
import { e, pageHeader, kindBadge } from './helpers.js';
import { store } from '../store.js';
import { announce } from '../a11y.js';
import { choose, expectation, update as banditUpdate } from '../casino/bandit.js';
import { makeRound, resolveBet, calibration, adaLine } from '../casino/chrono.js';

const AVATARS = ['🎩', '🃏', '🎲', '♠️', '♥️', '♦️', '♣️', '🪙', '🦉', '🤖'];
const SECRET_PRICE = 15;

export function render(ctx) {
  const s = store.get();
  const n = ctx.rooms.length;
  const gradient = ctx.rooms.map((r, i) => `${r.color} ${(i * 100) / n}% ${((i + 1) * 100) / n}%`).join(', ');
  return `${pageHeader({
    eyebrow: 'Rien ne va plus… sauf la curiosité',
    title: '🎰 Le Casino du Temps',
    intro: 'Les mécaniques du casino, détournées pour explorer le musée. Les jetons se gagnent en découvrant des œuvres (+1) et en terminant des visites (+3).'
  })}
  <p class="notice">🛡️ <strong>Aucun argent réel.</strong> Les jetons de curiosité ne s'achètent pas, ne s'échangent pas et ne valent rien hors du musée. Ici, on ne perd que du temps… et on gagne des découvertes.</p>

  <div class="casino-bar card">
    <p class="token-big"><span aria-hidden="true">🪙</span> <strong id="casino-tokens">${s.tokens}</strong> jetons</p>
    <fieldset class="avatars"><legend>Votre avatar de joueur</legend>
      ${AVATARS.map((a) => `<label class="avatar-opt"><input type="radio" name="avatar" value="${a}" ${s.avatar === a ? 'checked' : ''}><span aria-hidden="true">${a}</span><span class="visually-hidden">Avatar ${a}</span></label>`).join('')}
    </fieldset>
  </div>

  <section class="casino-section" aria-labelledby="wheel-title">
    <div class="split">
      <div>
        <h2 id="wheel-title">🎡 La Roue du Temps</h2>
        <p>La roue ne tourne pas au hasard : un algorithme de <strong>bandit manchot</strong> (échantillonnage de Thompson, de l'apprentissage par renforcement) apprend de vos 👍 / 😐 et choisit la salle qui a le plus de chances de vous plaire, tout en gardant une part d'exploration.</p>
        <button class="btn btn-lg" id="spin" type="button">Faire tourner (gratuit)</button>
        <div id="wheel-result" class="wheel-result" aria-live="polite"></div>
      </div>
      <div class="wheel-wrap">
        <div class="wheel-pointer" aria-hidden="true">▼</div>
        <div id="wheel" class="wheel" style="background: conic-gradient(${gradient})" role="img" aria-label="Roue des six salles du musée">
          ${ctx.rooms.map((r, i) => `<span class="wheel-label" style="--angle:${(i + 0.5) * (360 / n)}deg" aria-hidden="true">${r.emoji}</span>`).join('')}
        </div>
      </div>
    </div>
    <details class="card explain">
      <summary>Ce que l'algorithme sait de vous (transparence)</summary>
      <p>Probabilité estimée que chaque salle vous plaise (moyenne de la loi Bêta a/(a+b), a = 1 + 👍, b = 1 + 😐). Ces données restent dans votre navigateur.</p>
      <ul class="bandit-bars">${ctx.rooms.map((r) => banditBar(r, s.bandit)).join('')}</ul>
    </details>
  </section>

  <section class="casino-section" aria-labelledby="chrono-title">
    <h2 id="chrono-title">🃏 Pari Chrono contre Ada</h2>
    <p>Ada, la croupière IA, vous souffle un indice avec un niveau de confiance. Elle est <strong>parfaitement calibrée</strong> : quand elle annonce 70 %, elle a raison 7 fois sur 10… et bluffe le reste du temps. Faut-il la croire ?</p>
    <div class="card chrono" id="chrono"></div>
    <p class="small" id="ada-calibration"></p>
  </section>

  <section class="casino-section" aria-labelledby="secret-title">
    <h2 id="secret-title">🔒 La salle secrète</h2>
    <div id="secret" class="card"></div>
  </section>`;
}

function banditBar(room, bandit) {
  const p = Math.round(expectation(bandit, room.id) * 100);
  return `<li><span>${room.emoji} ${e(room.name)}</span><span class="meter" role="img" aria-label="${p} %"><span style="width:${p}%;background:${room.color}"></span></span><span>${p} %</span></li>`;
}

function renderSecret(ctx, el) {
  const s = store.get();
  if (s.secretUnlocked) {
    el.innerHTML = `<h3>${e(ctx.secret.title)}</h3><p>${e(ctx.secret.description)}</p>
      <ul class="secret-list">${ctx.secret.items.map((i) => `<li><span aria-hidden="true">${i.emoji}</span> <strong>${e(i.title)}</strong> — ${e(i.text)}</li>`).join('')}</ul>`;
    return;
  }
  el.innerHTML = `<p>Une salle que l'on ne visite qu'avec ${SECRET_PRICE} jetons… ou en connaissant le code secret des joueurs d'antan (↑ ↑ ↓ ↓ ← → ← → B A).</p>
    <button class="btn" type="button" id="unlock" ${s.tokens < SECRET_PRICE ? 'disabled' : ''}>Déverrouiller (${SECRET_PRICE} 🪙)</button>
    ${s.tokens < SECRET_PRICE ? `<p class="small">Encore ${SECRET_PRICE - s.tokens} jetons : explorez quelques œuvres !</p>` : ''}`;
  el.querySelector('#unlock')?.addEventListener('click', () => {
    store.update((st) => {
      st.tokens -= SECRET_PRICE;
      st.secretUnlocked = true;
    });
    renderSecret(ctx, el);
    announce('Salle secrète déverrouillée !');
  });
}

export function mount(root, ctx) {
  const tokensEl = root.querySelector('#casino-tokens');
  const unsub = store.subscribe((s) => (tokensEl.textContent = s.tokens));

  root.querySelectorAll('[name=avatar]').forEach((r) => r.addEventListener('change', () => store.update((s) => (s.avatar = r.value))));

  // ---- Wheel of Time ------------------------------------------------------
  const wheel = root.querySelector('#wheel');
  const result = root.querySelector('#wheel-result');
  const spinBtn = root.querySelector('#spin');
  let rotation = 0;
  spinBtn.addEventListener('click', () => {
    const s = store.get();
    const { arm, draws } = choose(s.bandit, ctx.rooms.map((r) => r.id));
    const idx = ctx.rooms.findIndex((r) => r.id === arm);
    const seg = 360 / ctx.rooms.length;
    const reduce = document.documentElement.classList.contains('reduce-motion');
    // Pointer is at the top: rotate so the chosen segment's centre ends under it.
    const target = 360 - (idx + 0.5) * seg;
    rotation += (reduce ? 0 : 360 * 4) + ((target - (rotation % 360) + 360) % 360);
    wheel.style.transform = `rotate(${rotation}deg)`;
    spinBtn.disabled = true;
    result.innerHTML = '<p>La roue tourne…</p>';
    setTimeout(() => {
      spinBtn.disabled = false;
      const room = ctx.roomById.get(arm);
      const unseen = ctx.exhibits.filter((x) => x.room === arm && !s.visited.includes(x.id));
      const pick = (unseen.length ? unseen : ctx.exhibits.filter((x) => x.room === arm))[Math.floor(Math.random() * (unseen.length || 1))];
      const p = Math.round(expectation(s.bandit, arm) * 100);
      result.innerHTML = `<div class="card wheel-card" style="--room:${room.color}">
        <p class="eyebrow">La roue s'arrête sur…</p>
        <h3>${room.emoji} ${e(room.name)}</h3>
        <p>Suggestion : <a href="#/oeuvre/${pick.id}">${pick.emoji} ${e(pick.title)} (${pick.year})</a> ${kindBadge(pick)}</p>
        <p class="small"><strong>Pourquoi ?</strong> Tirage de Thompson : cette salle a obtenu ${Math.round(draws[arm] * 100)} % au tirage (estimation moyenne de vos goûts : ${p} %). ${unseen.length ? 'Œuvre choisie parmi celles que vous n’avez pas encore vues.' : 'Vous avez tout vu ici, bravo !'}</p>
        <div class="feedback" role="group" aria-label="Cette suggestion vous plaît ?">
          <button class="btn btn-sm" data-fb="1">👍 Bonne pioche</button>
          <button class="btn btn-sm btn-ghost" data-fb="0">😐 Bof</button>
        </div></div>`;
      result.querySelectorAll('[data-fb]').forEach((b) =>
        b.addEventListener('click', () => {
          store.update((st) => (st.bandit = banditUpdate(st.bandit, arm, b.dataset.fb === '1')));
          result.querySelector('.feedback').innerHTML = '<p>Merci, l’algorithme a mis à jour ses croyances.</p>';
          root.querySelector('.bandit-bars').innerHTML = ctx.rooms.map((r) => banditBar(r, store.get().bandit)).join('');
        })
      );
      announce(`La roue s'arrête sur ${room.name}.`);
    }, reduce ? 50 : 3200);
  });

  // ---- Pari Chrono --------------------------------------------------------
  const chrono = root.querySelector('#chrono');
  const calEl = root.querySelector('#ada-calibration');
  const showCalibration = () => {
    const c = calibration(store.get().ada);
    calEl.textContent = c ? `Calibration d'Ada sur ${c.calls} paris : confiance annoncée ${c.announced} %, justesse observée ${c.observed} %.` : '';
  };
  function newRound() {
    const round = makeRound(ctx.exhibits);
    const max = Math.max(1, Math.min(5, store.get().tokens));
    const hintLabel = round.question.options.find((o) => o.value === round.hint).label;
    chrono.innerHTML = `
      <p class="chrono-q">${e(round.question.ask(round.ex))}</p>
      <p class="ada"><span aria-hidden="true">🤖</span> <strong>Ada :</strong> « Je dirais <strong>${e(hintLabel)}</strong>. Confiance : ${Math.round(round.confidence * 100)} %. ${e(adaLine(round.confidence))} »</p>
      <form class="bet-form">
        <fieldset><legend>Votre réponse</legend>
          ${round.question.options.map((o, i) => `<label><input type="radio" name="choice" value="${o.value}" ${i === 0 ? 'checked' : ''}> ${e(o.label)}</label>`).join('')}
        </fieldset>
        <label>Mise : <input type="number" name="stake" min="1" max="${max}" value="1"> 🪙 (max ${max})</label>
        <button class="btn" type="submit" ${store.get().tokens < 1 ? 'disabled' : ''}>Parier</button>
        ${store.get().tokens < 1 ? '<p class="small">Plus de jetons ? Explorez une œuvre pour en regagner un.</p>' : ''}
      </form>`;
    chrono.querySelector('form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const data = new FormData(ev.target);
      const stake = Math.max(1, Math.min(max, Number(data.get('stake')) || 1));
      const { won, delta } = resolveBet(round, data.get('choice'), stake);
      store.update((s) => {
        s.tokens = Math.max(0, s.tokens + delta);
        s.ada.calls += 1;
        s.ada.correct += round.honest ? 1 : 0;
        s.ada.sumConfidence += round.confidence;
      });
      const truthLabel = round.question.options.find((o) => o.value === round.truth).label;
      chrono.innerHTML = `<p class="chrono-outcome ${won ? 'win' : 'lose'}">${won ? `🎉 Gagné ! +${stake} 🪙` : `😅 Perdu… −${stake} 🪙`}</p>
        <p>Bonne réponse : <strong>${e(truthLabel)}</strong> — <a href="#/oeuvre/${round.ex.id}">${round.ex.emoji} ${e(round.ex.title)} (${round.ex.year})</a>.</p>
        <p>Ada ${round.honest ? 'disait vrai' : 'bluffait'} (confiance annoncée ${Math.round(round.confidence * 100)} %).</p>
        <button class="btn" type="button" id="again">Nouvelle manche</button>`;
      announce(won ? `Gagné, plus ${stake} jetons.` : `Perdu, moins ${stake} jetons.`);
      chrono.querySelector('#again').addEventListener('click', newRound);
      chrono.querySelector('#again').focus();
      showCalibration();
    });
  }
  newRound();
  showCalibration();

  // ---- Secret room --------------------------------------------------------
  const secret = root.querySelector('#secret');
  renderSecret(ctx, secret);
  const unsubSecret = store.subscribe(() => renderSecret(ctx, secret));

  return () => {
    unsub();
    unsubSecret();
  };
}
