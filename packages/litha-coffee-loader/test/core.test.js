import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampProgress, nextIndeterminate, mergeOptions, milestone, cupPath, DRINKS, DEFAULTS } from '../src/litha-coffee-loader.js';

test('clampProgress bounds and sanitises values', () => {
  assert.equal(clampProgress(-5), 0);
  assert.equal(clampProgress(150), 100);
  assert.equal(clampProgress('42'), 42);
  assert.equal(clampProgress('café'), 0);
  assert.equal(clampProgress(undefined), 0);
});

test('indeterminate progress approaches but never reaches 90%', () => {
  let p = 0;
  for (let i = 0; i < 1000; i++) p = nextIndeterminate(p);
  assert.ok(p < 90 && p > 89);
  assert.ok(nextIndeterminate(10) > 10);
});

test('mergeOptions applies defaults and rejects unknown drinks', () => {
  const o = mergeOptions({ drink: 'mocaccino-quantique', colors: { accent: 'red' } });
  assert.equal(o.drink, DEFAULTS.drink);
  assert.equal(o.colors.accent, 'red');
  assert.equal(o.colors.machine, DEFAULTS.colors.machine);
  assert.equal(o.sound, false, 'sound must be off by default');
  assert.deepEqual(mergeOptions({ messages: [] }).messages, DEFAULTS.messages);
});

test('milestones are announced once at 25/50/75', () => {
  assert.equal(milestone(20, 30), 25);
  assert.equal(milestone(30, 40), null);
  assert.equal(milestone(74, 100), 75);
});

test('each drink has a distinct cup geometry', () => {
  const tops = Object.keys(DRINKS).map((d) => cupPath(d).top);
  assert.equal(new Set(tops).size, tops.length);
  assert.match(cupPath('lungo').body, /^M[\d.]+ [\d.]+ L/);
});

test('module can be imported without a DOM (SSR safe)', async () => {
  const mod = await import('../src/litha-coffee-loader.js');
  assert.equal(typeof mod.LithaCoffeeLoader, 'function');
  assert.throws(() => mod.createCoffeeLoader(), /browser/);
});
