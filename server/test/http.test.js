import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createApp } from '../src/app.js';
import { createCopilotService } from '../src/copilot/service.js';

let server;
let base;
before(async () => {
  server = createServer(createApp({ copilot: createCopilotService({ provider: null, options: { timeoutMs: 100, cacheSize: 5, maxSources: 4 } }), rateLimit: 3 }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test('home page is served with security headers', async () => {
  const res = await fetch(base + '/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.match(await res.text(), /Musée 2046/);
});

test('path traversal is refused', async () => {
  for (const p of ['/../server/src/config.js', '/%2e%2e/%2e%2e/etc/passwd', '/..%2f..%2fpackage.json']) {
    const res = await fetch(base + p);
    assert.equal(res.status, 404, p);
  }
});

test('side projects are mounted', async () => {
  assert.equal((await fetch(base + '/litha/demo/')).status, 200);
  assert.equal((await fetch(base + '/litha/dist/litha-coffee-loader.js')).status, 200);
  assert.equal((await fetch(base + '/pitch/')).status, 200);
});

test('transparency endpoint exposes config but never secrets', async () => {
  const info = await (await fetch(base + '/api/copilot/info')).json();
  assert.ok(info.systemPrompt && info.limits.length && info.dataSent.length);
  assert.doesNotMatch(JSON.stringify(info), /sk-|api[_-]?key"\s*:/i);
});

test('copilot validates input and rate-limits', async () => {
  const bad = await fetch(base + '/api/copilot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"q":1}' });
  assert.equal(bad.status, 400);
  const big = await fetch(base + '/api/copilot', { method: 'POST', body: JSON.stringify({ question: 'x'.repeat(10000) }) });
  assert.equal(big.status, 413);
  const ok = await fetch(base + '/api/copilot', { method: 'POST', body: JSON.stringify({ question: 'vaccin' }) });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).mode, 'degrade');
  const limited = await fetch(base + '/api/copilot', { method: 'POST', body: JSON.stringify({ question: 'vaccin' }) });
  assert.equal(limited.status, 429, 'limit of 3 per minute reached');
  assert.ok(limited.headers.get('retry-after'));
});
