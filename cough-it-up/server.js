import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { randomBytes, randomInt } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { Game } from './sim.js';
import { TICK } from './public/js/shared.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
const GONE_MS = 15_000, MAX_GAMES = 60;

function lanAddress(port) {
  for (const list of Object.values(networkInterfaces())) for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal && /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) return `http://${a.address}:${port}`;
  return null;
}

export function createServer() {
  const games = new Map(), sockets = new Map();
  const server = http.createServer(async (req, res) => {
    try {
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname); const file = path.join(PUBLIC, url === '/' ? 'index.html' : url);
      if (!file.startsWith(PUBLIC + path.sep)) throw new Error('outside public');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': /\.woff2$|vendor/.test(file) ? 'max-age=604800' : 'no-cache', 'x-content-type-options': 'nosniff' }); res.end(body);
    } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Nothing here.'); }
  });
  const wss = new WebSocketServer({ server, maxPayload: 1024 });
  const tell = (id, text) => { const ws = sockets.get(id); if (ws?.readyState === 1 && ws.bufferedAmount < 65536) ws.send(text); };
  const newCode = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (games.has(c)); return c; };

  wss.on('connection', (ws) => {
    ws.alive = true; let budget = 160; const refill = setInterval(() => { budget = 160; }, 2000);
    ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
    const reply = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
    ws.on('message', (raw) => {
      if (budget-- <= 0) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
      const g = ws.game;
      if (m.t === 'i') { // one step of input: [sequence, x, z, buttons]
        const p = g?.players.get(ws.pid); if (!p || p.queue.length > 12 || ![m.s, m.x, m.z, m.b].every(Number.isFinite)) return;
        p.queue.push({ s: m.s, x: Math.max(-1, Math.min(1, m.x)), z: Math.max(-1, Math.min(1, m.z)), b: m.b & 31 }); return;
      }
      if (m.t === 'create' || m.t === 'join') {
        if (g) return; let game;
        if (m.t === 'create') { if (games.size >= MAX_GAMES) return reply({ t: 'error', text: 'Every room is busy right now. Try again soon.' }); game = new Game(newCode()); game.keys = new Map(); games.set(game.code, game); }
        else game = games.get(String(m.code || '').toUpperCase());
        if (!game) return reply({ t: 'error', gone: true, text: 'No room has that code. Check the letters and try again.' });
        const back = typeof m.key === 'string' && game.keys.get(m.key); const same = back && game.players.has(back); const id = same ? back : randomBytes(4).toString('hex'); const key = same ? m.key : randomBytes(16).toString('hex');
        if (!same) { const no = game.add(id, m); if (no) return reply({ t: 'error', gone: true, text: no }); game.keys.set(key, id); }
        const old = sockets.get(id); ws.pid = id; ws.game = game; sockets.set(id, ws); if (old && old !== ws) old.close(4000, 'opened elsewhere');
        game.setOnline(id, true); game.players.get(id).ack = 0; reply({ t: 'welcome', you: id, code: game.code, key, lan: lanAddress(server.address().port) }); reply({ t: 'belly', b: game.players.get(id).belly }); reply(game.info()); return;
      }
      if (!g) return;
      if (m.t === 'ping') return reply({ t: 'pong', at: m.at });
      if (m.t === 'leave') { const id = ws.pid; ws.game = ws.pid = null; sockets.delete(id); g.remove(id); return; }
      g.command(ws.pid, m);
      if (m.t === 'kick' && !g.players.has(m.id)) { const k = sockets.get(m.id); if (k?.game === g) { k.send('{"t":"kicked"}'); k.game = k.pid = null; sockets.delete(m.id); } }
    });
    ws.on('close', () => { clearInterval(refill); const { game, pid } = ws; if (!game || sockets.get(pid) !== ws) return; sockets.delete(pid); game.setOnline(pid, false); setTimeout(() => { if (!sockets.has(pid)) game.remove(pid); }, GONE_MS).unref(); });
  });

  function pump(g, n) {
    for (let i = 0; i < n; i++) g.step(); g.turn = (g.turn || 0) + 1;
    const people = g.all().filter((p) => !p.bot && p.online); if (!people.length) { g.lonely = (g.lonely || 0) + 1; if (g.lonely > 900) games.delete(g.code); g.events = []; return; } g.lonely = 0;
    const info = JSON.stringify(g.info()); if (info !== g.lastInfo) { g.lastInfo = info; for (const p of people) tell(p.id, info); }
    if (g.turn % 2 && !g.events.length) return; // 15 world updates a second, sooner when something happens
    const world = JSON.stringify(g.world()).slice(0, -1); const ev = g.events; g.events = [];
    for (const p of people) { const e = ev.filter((x) => !x.to || x.to.includes(p.id)).map(({ to, ...x }) => x); tell(p.id, `${world},"a":${p.ack}${e.length ? `,"e":${JSON.stringify(e)}` : ''}}`); const b = p.belly.join(); if (b !== p.toldBelly) { p.toldBelly = b; tell(p.id, JSON.stringify({ t: 'belly', b: p.belly })); } }
  }
  let last = performance.now(), owed = 0;
  const loop = setInterval(() => { const now = performance.now(); owed = Math.min(0.25, owed + (now - last) / 1000); last = now; const n = Math.floor(owed / TICK); if (!n) return; owed -= n * TICK; for (const g of games.values()) { try { pump(g, n); } catch (err) { console.error(`Room ${g.code} stopped:`, err); for (const p of g.all()) tell(p.id, JSON.stringify({ t: 'error', gone: true, text: 'This room broke. Please start a new one.' })); games.delete(g.code); } } }, 1000 / 60);
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25_000);
  server.on('close', () => { clearInterval(loop); clearInterval(beat); }); server.games = games; server.wss = wss; return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 3220;
  createServer().listen(port, () => { console.log(`Cough It Up is open at http://localhost:${port}`); const lan = lanAddress(port); if (lan) console.log(`Friends on the same Wi-Fi: ${lan}`); });
}
