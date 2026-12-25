import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { randomBytes, randomInt } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { Table } from './game.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so codes never spell anything
const LEAVE_LOBBY_MS = 15_000;
const EMPTY_TABLE_MS = 120_000;
const MAX_TABLES = 500;

function lanAddress(port) {
  for (const list of Object.values(networkInterfaces())) for (const a of list ?? []) {
    if (a.family === 'IPv4' && !a.internal && /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) return `http://${a.address}:${port}`;
  }
  return null;
}

export function createServer({ speed = 1 } = {}) {
  const tables = new Map();
  const sockets = new Map(); // playerId -> socket

  const server = http.createServer(async (req, res) => {
    try {
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const file = path.join(PUBLIC, url === '/' ? 'index.html' : url);
      if (!file.startsWith(PUBLIC + path.sep)) throw new Error('outside public');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': /\.woff2$|[\\/]vendor[\\/]/.test(file) ? 'max-age=604800' : 'no-cache', 'x-content-type-options': 'nosniff' });
      res.end(body);
    } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Nothing here.'); }
  });

  const wss = new WebSocketServer({ server, maxPayload: 2048 });
  const send = (id, msg) => { const ws = sockets.get(id); if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };
  const newCode = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (tables.has(c)); return c; };

  wss.on('connection', (ws) => {
    ws.alive = true;
    let budget = 30;
    const refill = setInterval(() => { budget = 30; }, 2000);
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    const reply = (msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));

    ws.on('message', (raw) => {
      if (budget-- <= 0) return;
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;

      if (m.t === 'create' || m.t === 'join') {
        if (ws.pid) return;
        let table;
        if (m.t === 'create') {
          if (tables.size >= MAX_TABLES) return reply({ t: 'error', text: 'Every table is taken right now. Try again soon.' });
          table = new Table(newCode(), { send, speed });
          table.keys = new Map(); // secret key -> playerId, for coming back after a refresh
          tables.set(table.code, table);
        } else table = tables.get(String(m.code || '').toUpperCase());
        if (!table) return reply({ t: 'error', gone: true, text: 'No table has that code. Check the letters and try again.' });

        const back = typeof m.key === 'string' && table.keys.get(m.key);
        const id = back && table.players.has(back) ? back : randomBytes(5).toString('hex');
        const key = id === back ? m.key : randomBytes(16).toString('hex');
        const old = sockets.get(id);
        ws.pid = id; ws.table = table;
        sockets.set(id, ws);
        if (old && old !== ws) old.close(4000, 'opened elsewhere');
        reply({ t: 'welcome', code: table.code, key, lan: lanAddress(server.address().port) });
        if (id === back) table.setOnline(id, true);
        else {
          const problem = table.addPlayer(id, m);
          if (problem) { sockets.delete(id); ws.pid = ws.table = null; return reply({ t: 'error', gone: true, text: problem }); }
          table.keys.set(key, id);
        }
        return;
      }
      if (m.t === 'leave' && ws.table) { const { table, pid } = ws; ws.table = ws.pid = null; sockets.delete(pid); table.removePlayer(pid); return sweep(table); }
      // walking about and quick reactions: passed straight on to the others, never part of the rules
      if ((m.t === 'move' || m.t === 'emote') && ws.table) {
        const msg = m.t === 'move' ? { t: 'move', id: ws.pid, x: Math.round(m.x), y: Math.round(m.y) } : { t: 'emote', id: ws.pid, n: m.n | 0 };
        if (m.t === 'move' && !(msg.x >= 0 && msg.x <= 1200 && msg.y >= 0 && msg.y <= 800)) return;
        for (const id of ws.table.players.keys()) if (id !== ws.pid) send(id, msg);
        return;
      }
      ws.table?.handle(ws.pid, m);
      if (m.t === 'kick' && ws.table && !ws.table.players.has(m.id)) { const k = sockets.get(m.id); if (k?.table === ws.table) { k.table = k.pid = null; sockets.delete(m.id); } }
    });

    ws.on('close', () => {
      clearInterval(refill);
      const { table, pid } = ws;
      if (!table || sockets.get(pid) !== ws) return;
      sockets.delete(pid);
      table.setOnline(pid, false);
      setTimeout(() => { if (table.phase === 'lobby' && !sockets.has(pid)) { table.removePlayer(pid); sweep(table); } }, LEAVE_LOBBY_MS * speed).unref();
      setTimeout(() => sweep(table), EMPTY_TABLE_MS * speed).unref();
    });
  });

  function sweep(table) { if (!table.humans().length && ![...table.keys.values()].some((id) => sockets.has(id))) { table.clear(); tables.delete(table.code); } }
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25_000);
  server.on('close', () => { clearInterval(beat); for (const t of tables.values()) t.clear(); });
  server.tables = tables;
  server.wss = wss;
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 3210;
  createServer().listen(port, () => {
    console.log(`Odd Eye is open at http://localhost:${port}`);
    const lan = lanAddress(port);
    if (lan) console.log(`Friends on the same Wi-Fi: ${lan}`);
  });
}
