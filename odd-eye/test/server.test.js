import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createServer } from '../server.js';

const client = (port) => new Promise((ok) => {
  const ws = new WebSocket(`ws://localhost:${port}`); const c = { ws, all: [], last: null, send: (m) => ws.send(JSON.stringify(m)) };
  c.until = async (f) => { for (let i = 0; i < 300; i++) { const m = c.all.find(f); if (m) return m; await new Promise((r) => setTimeout(r, 10)); } throw new Error('timed out'); };
  ws.on('message', (d) => c.all.push(JSON.parse(d))); ws.on('open', () => ok(c));
});

test('create, join, start, drop, and come back to the same seat', async (t) => {
  const server = createServer(); await new Promise((r) => server.listen(0, r)); const { port } = server.address();
  t.after(() => { for (const c of server.wss.clients) c.terminate(); server.close(); });
  const a = await client(port); a.send({ t: 'create', name: 'Ann' }); const { code } = await a.until((m) => m.t === 'welcome');
  const b = await client(port); b.send({ t: 'join', code: code.toLowerCase(), name: '<b>Bo</b>' }); const { key } = await b.until((m) => m.t === 'welcome');
  const c = await client(port); c.send({ t: 'join', code, name: 'Ann' });
  const full = await a.until((m) => m.players?.length === 3); assert.equal(new Set(full.players.map((p) => p.name)).size, 3);
  a.send({ t: 'start' }); const st = await b.until((m) => m.phase === 'card');
  b.ws.close(); await a.until((m) => m.phase === 'card' && m.players.some((p) => !p.online));
  const b2 = await client(port); b2.send({ t: 'join', code, key }); const again = await b2.until((m) => m.t === 'state'); assert.equal(again.you, st.you);
  const x = await client(port); x.ws.send('not json'); x.send({ t: 'join', code: 'ZZZZ' }); assert.ok((await x.until((m) => m.t === 'error')).gone);
});

test('serves the page but nothing outside public', async (t) => {
  const server = createServer(); await new Promise((r) => server.listen(0, r)); const base = `http://localhost:${server.address().port}`; t.after(() => server.close());
  assert.equal((await fetch(base + '/')).status, 200); assert.equal((await fetch(base + '/js/rooms.js')).status, 200);
  for (const p of ['/..%2fserver.js', '/%2e%2e/game.js', '/..%5cserver.js', '/nope']) assert.equal((await fetch(base + p)).status, 404);
});
