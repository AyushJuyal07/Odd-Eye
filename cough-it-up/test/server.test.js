import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createServer } from '../server.js';
const client = (port) => new Promise((ok) => { const ws = new WebSocket(`ws://localhost:${port}`); const c = { ws, all: [], send: (m) => ws.send(JSON.stringify(m)) }; c.until = async (f) => { for (let i = 0; i < 400; i++) { const m = c.all.find(f); if (m) return m; await new Promise((r) => setTimeout(r, 10)); } throw new Error('timed out'); }; ws.on('message', (d) => c.all.push(JSON.parse(d))); ws.on('open', () => ok(c)); });

test('join, move, drop and come back', async (t) => {
  const s = createServer(); await new Promise((r) => s.listen(0, r)); const { port } = s.address(); t.after(() => { for (const c of s.wss.clients) c.terminate(); s.close(); });
  const a = await client(port); a.send({ t: 'create', name: 'Ann' }); const w = await a.until((m) => m.t === 'welcome'); const b = await client(port); b.send({ t: 'join', code: w.code.toLowerCase(), name: '<b>Bo</b>' }); const wb = await b.until((m) => m.t === 'welcome');
  const first = (await a.until((m) => m.t === 'w' && m.p.length === 2)).p.find((p) => p[0] === w.you); for (let i = 1; i <= 20; i++) { a.send({ t: 'i', s: i, x: 0, z: -1, b: 0 }); await new Promise((r) => setTimeout(r, 25)); }
  const later = await a.until((m) => m.t === 'w' && m.a >= 18); assert.ok(later.p.find((p) => p[0] === w.you)[2] < first[2] - 0.5);
  for (const bad of ['x', '[]', 'null', '{"t":"i","s":"a"}', '{"t":"i","s":1,"x":1e999,"z":0,"b":0}']) a.ws.send(bad);
  b.ws.close(); await a.until((m) => m.t === 'info' && m.players.some((p) => !p.online)); const b2 = await client(port); b2.send({ t: 'join', code: w.code, key: wb.key }); assert.equal((await b2.until((m) => m.t === 'welcome')).you, wb.you);
  for (const p of ['/..%2fserver.js', '/%2e%2e/sim.js', '/..%5cserver.js']) assert.equal((await fetch(`http://localhost:${port}${p}`)).status, 404);
});
