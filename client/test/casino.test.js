import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choose, update, expectation, sampleBeta } from '../js/casino/bandit.js';
import { makeRound, resolveBet, calibration } from '../js/casino/chrono.js';
import { readFileSync } from 'node:fs';

const exhibits = JSON.parse(readFileSync(new URL('../data/exhibits.json', import.meta.url)));

// Deterministic PRNG (mulberry32)
const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

test('Beta samples stay in [0,1] with the right mean', () => {
  const r = rng(1);
  let sum = 0;
  for (let i = 0; i < 4000; i++) {
    const x = sampleBeta(8, 2, r);
    assert.ok(x >= 0 && x <= 1);
    sum += x;
  }
  assert.ok(Math.abs(sum / 4000 - 0.8) < 0.02);
});

test('Thompson sampling learns the preferred room', () => {
  let bandit = {};
  for (let i = 0; i < 12; i++) bandit = update(bandit, 'espace', true);
  for (let i = 0; i < 6; i++) bandit = update(bandit, 'sante', false);
  assert.ok(expectation(bandit, 'espace') > 0.9);
  const r = rng(42);
  let espace = 0;
  for (let i = 0; i < 500; i++) if (choose(bandit, ['espace', 'sante', 'planete'], r).arm === 'espace') espace++;
  assert.ok(espace > 350, `espace chosen ${espace}/500`);
  assert.ok(espace < 500, 'still explores sometimes');
});

test('Ada is calibrated: announced confidence ~ observed accuracy', () => {
  const r = rng(7);
  const ada = { calls: 0, correct: 0, sumConfidence: 0 };
  for (let i = 0; i < 5000; i++) {
    const round = makeRound(exhibits, r);
    ada.calls++;
    ada.correct += round.hint === round.truth ? 1 : 0;
    ada.sumConfidence += round.confidence;
  }
  const c = calibration(ada);
  assert.ok(Math.abs(c.announced - c.observed) <= 2, JSON.stringify(c));
});

test('bets resolve symmetrically', () => {
  const round = { truth: 'futur' };
  assert.deepEqual(resolveBet(round, 'futur', 3), { won: true, delta: 3 });
  assert.deepEqual(resolveBet(round, 'histoire', 2), { won: false, delta: -2 });
});
