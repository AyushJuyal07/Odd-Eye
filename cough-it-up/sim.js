// The rules. Runs only on the server, 30 times a second. Nothing here knows about sockets.
import { TICK, TUNE, BTN, PROPS, DOORS, ITEMS, LOOKS, R, settle, walk } from './public/js/shared.js';
import { think } from './bots.js';

export const MIN_PLAYERS = 2, MAX_PLAYERS = 8;
const NAMES = ['Mabel', 'Otto', 'Ines', 'Rufus', 'Dot', 'Casper', 'Wilma'];
const JUNK = ['duck', 'duck', 'sock', 'sock', 'spoon', 'fish', 'dice', 'sponge'];
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Game {
  constructor(code, { rng = Math.random } = {}) {
    this.code = code; this.rng = rng; this.players = new Map(); this.hostId = null; this.phase = 'lobby'; this.t = 0; this.round = 0; this.rounds = 3;
    this.items = []; this.props = PROPS.map(() => ({ open: false, who: null })); this.door = null; this.events = []; this.nextItem = 1; this.locked = [];
  }
  pick(a) { return a[Math.floor(this.rng() * a.length)]; }
  shuffle(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // `to` limits who is told. Anything that would give away the key holder must use it.
  emit(e, data = {}, to = null) { this.events.push({ e, ...data, ...(to ? { to } : {}) }); }
  all() { return [...this.players.values()]; }

  // ---- people ----
  add(id, { name, look, bot = false }) {
    if (this.players.size >= MAX_PLAYERS) return 'This room is full. Eight is the limit.';
    const used = new Set(this.all().map((p) => p.look)); if (!LOOKS.includes(look) || used.has(look)) look = LOOKS.find((l) => !used.has(l));
    let clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Stranger'; const names = new Set(this.all().map((p) => p.name.toLowerCase()));
    for (let i = 2, stem = clean.slice(0, 12); names.has(clean.toLowerCase()); i++) clean = `${stem} ${i}`;
    const p = { id, name: clean, look, bot, online: true, score: 0, stats: { shaken: 0, fooled: 0, opened: 0 }, queue: [], ack: 0, last: 0, idle: 0 };
    this.players.set(id, p); if (!this.hostId && !bot) this.hostId = id; this.place(p, this.players.size - 1);
    if (this.phase !== 'lobby') p.state = 'watch';
    return null;
  }
  addBot() { const t = new Set(this.all().map((p) => p.name)); return this.add('bot' + Math.floor(this.rng() * 1e9).toString(36), { name: NAMES.find((n) => !t.has(n)) || 'Bot', bot: true }); }
  remove(id) {
    const p = this.players.get(id); if (!p) return; this.letGo(p); this.empty(p); this.players.delete(id);
    if (id === this.hostId) this.hostId = this.all().find((q) => !q.bot && q.online)?.id ?? null;
  }
  setOnline(id, on) {
    const p = this.players.get(id); if (!p) return; p.online = on; p.queue = []; p.mx = p.mz = 0;
    if (!on && id === this.hostId) this.hostId = this.all().find((q) => !q.bot && q.online)?.id ?? id; else if (on && !this.players.get(this.hostId)?.online) this.hostId = id;
  }
  place(p, i) {
    const a = (i / MAX_PLAYERS) * Math.PI * 2; const s = { x: 0.2 + Math.sin(a) * 1.7, z: 0.75 + Math.cos(a) * 0.9 }; settle(s);
    Object.assign(p, { x: s.x, z: s.z, vx: 0, vz: 0, dir: a, state: 'free', time: 0, prog: 0, esc: 0, belly: [], other: null, firm: 0, safe: 0, cool: 0, jing: 0, prev: 0, mx: 0, mz: 0, target: null, brain: {} });
  }

  // ---- match flow ----
  command(id, m) {
    if (id !== this.hostId) return;
    if (m.t === 'bot' && this.phase === 'lobby') this.addBot();
    else if (m.t === 'kick' && this.phase === 'lobby' && m.id !== id) this.remove(m.id);
    else if (m.t === 'start' && (this.phase === 'lobby' || this.phase === 'final') && this.players.size >= MIN_PLAYERS) { this.round = 0; for (const p of this.all()) { p.score = 0; p.stats = { shaken: 0, fooled: 0, opened: 0 }; } this.begin(); }
    else if (m.t === 'lobby' && this.phase === 'final') this.toLobby();
  }
  toLobby() { this.phase = 'lobby'; this.reset(); }
  reset() { this.items = []; this.door = null; this.locked = []; this.props = PROPS.map(() => ({ open: false, item: null })); for (const p of this.all()) if (!p.online) this.remove(p.id); this.shuffle(this.all()).forEach((p, i) => this.place(p, i)); }
  begin() {
    if (this.players.size < MIN_PLAYERS) return this.toLobby();
    this.round++; this.winner = this.why = null; this.reset(); this.phase = 'intro'; this.t = TUNE.intro;
    const spots = this.shuffle(PROPS.map((_, i) => i)); ['bell', ...JUNK].forEach((k, i) => { this.props[spots[i]].item = k; });
    const [a, b] = TUNE.doorAt; this.doorAt = a + this.rng() * (b - a); this.clock = 0; this.opened = 0; this.keyIn = TUNE.keyFrom + Math.floor(this.rng() * (TUNE.keyTo - TUNE.keyFrom + 1)); this.emit('intro');
  }
  finish(why) { this.phase = 'result'; this.t = TUNE.result; this.why = why; this.locked = this.all().filter((p) => p.state !== 'out' && p.state !== 'watch').map((p) => p.id); for (const p of this.all()) { this.letGo(p); if (p.state !== 'out' && p.state !== 'watch') p.state = 'free'; } this.emit('over', { why }); }

  // ---- things in bellies and on the floor ----
  drop(kind, x, z, vx, vz, by = null) { const it = { id: this.nextItem++, kind, x, z, y: 0.8, vx, vz, vy: 3.2, by, hot: by ? 0.9 : 0 }; this.items.push(it); return it; }
  empty(p, power = 3.4) { const had = p.belly; p.belly = []; for (const k of had) { const a = this.rng() * 6.283; this.drop(k, p.x, p.z, Math.sin(a) * power, Math.cos(a) * power); } return had; }
  swallow(p, kind) { p.belly.push(kind); this.emit('gulp', { id: p.id }); this.emit('got', { kind }, [p.id]); }
  // Undo any hold this player is part of.
  letGo(p) {
    const q = p.other && this.players.get(p.other); p.other = null; if (!q || q.other !== p.id) return; q.other = null;
    for (const s of [p, q]) if (s.state === 'hold' || s.state === 'held') { s.state = 'free'; s.prog = s.esc = 0; if (s === q || s === p) settle(s); }
  }
  stun(p, time, vx = 0, vz = 0) { if (['out', 'watch', 'held'].includes(p.state)) return; this.letGo(p); p.state = 'stun'; p.time = time; p.prog = 0; p.vx = vx; p.vz = vz; }

  // ---- what buttons do ----
  hits(p, reach, wide) { const [s, c] = [Math.sin(p.dir), Math.cos(p.dir)]; return this.all().filter((q) => { if (q === p || ['out', 'watch', 'held'].includes(q.state)) return false; const d = near(p, q); return d < reach && (d < 0.5 || ((q.x - p.x) * s + (q.z - p.z) * c) / d > wide); }).sort((a, b) => near(p, a) - near(p, b)); }
  shove(p) {
    p.cool = TUNE.shoveCool; this.emit('shove', { id: p.id });
    for (const q of this.hits(p, TUNE.reach, 0.25)) { if (q.firm > 0) continue; const a = Math.atan2(q.x - p.x, q.z - p.z); this.stun(q, TUNE.shoveStun, Math.sin(a) * TUNE.shovePush, Math.cos(a) * TUNE.shovePush); this.emit('hit', { id: q.id, by: p.id }); }
  }
  grab(p) {
    const q = this.hits(p, TUNE.reach + 0.1, 0.1).find((x) => x.safe <= 0 && x.state !== 'hold'); p.cool = 0.45;
    if (!q) { this.emit('miss', { id: p.id }); return; }
    p.state = 'hold'; q.state = 'held'; p.other = q.id; q.other = p.id; p.prog = q.prog = q.esc = 0; this.emit('grab', { id: q.id, by: p.id });
  }
  fling(p) { const q = this.players.get(p.other); if (!q) return; this.letGo(p); const [s, c] = [Math.sin(p.dir), Math.cos(p.dir)]; q.x = p.x + s * 0.9; q.z = p.z + c * 0.9; settle(q); this.stun(q, TUNE.throwStun, s * TUNE.throwPush, c * TUNE.throwPush); q.fly = 0.5; q.safe = 1.6; p.cool = 0.8; this.emit('fling', { id: q.id, by: p.id }); }
  spit(p) {
    // Junk comes up before the key does.
    let i = p.belly.findLastIndex((k) => k !== 'key'); if (i < 0) i = p.belly.length - 1; if (i < 0) { p.cool = 0.4; this.emit('burp', { id: p.id }); return; }
    const [kind] = p.belly.splice(i, 1); const [s, c] = [Math.sin(p.dir), Math.cos(p.dir)]; const it = this.drop(kind, p.x + s * 0.5, p.z + c * 0.5, s * TUNE.spitSpeed, c * TUNE.spitSpeed, p.id); it.vy = 1.6; p.cool = 0.5; this.emit('spit', { id: p.id });
  }
  // What E would do from here. The browser asks the same question to label the button.
  useTarget(p) {
    const it = this.items.filter((i) => i.y < 0.4 && near(p, i) < 1.05).sort((a, b) => (b.kind === 'key') - (a.kind === 'key') || near(p, a) - near(p, b))[0]; const room = it && p.belly.length < TUNE.belly;
    if (room && it.kind === 'key') return { kind: 'item', it }; // a loose key beats everything
    if (this.door && !this.door.open && near(p, DOORS[this.door.spot]) < TUNE.doorReach) return { kind: 'door' };
    if (room) return { kind: 'item', it };
    let best = null, far = 1.0; PROPS.forEach((o, i) => { if (this.props[i].open) return; const dx = Math.max(Math.abs(p.x - o.x) - o.w / 2, 0), dz = Math.max(Math.abs(p.z - o.z) - o.d / 2, 0); const d = Math.hypot(dx, dz); if (d < far) { far = d; best = i; } }); return best === null ? null : { kind: 'prop', i: best };
  }
  act(p, b) {
    const down = b & ~p.prev; p.prev = b;
    if (p.state === 'held') { if (down & BTN.shove) { p.esc += TUNE.wriggle; this.emit('wriggle', { id: p.id }); } return; }
    if (p.state === 'hold') { if (down & BTN.shove) this.fling(p); else if (down & BTN.grab) { this.letGo(p); p.cool = 0.4; } return; }
    if (p.state === 'stun') return;
    const playing = this.phase === 'play';
    if (p.cool <= 0) { if (down & BTN.shove) { this.cancel(p); this.shove(p); return; } if (down & BTN.grab) { this.cancel(p); return this.grab(p); } if (down & BTN.spit && playing) { this.cancel(p); return this.spit(p); } }
    if (!playing) return;
    const u = b & BTN.use;
    if (!u) return this.cancel(p);
    if (p.state === 'free') {
      if (!(down & BTN.use)) return; const t = this.useTarget(p); if (!t) return; p.prog = 0; p.vx = p.vz = 0;
      if (t.kind === 'door') { p.state = 'cough'; this.emit('cough', { id: p.id }); } else if (t.kind === 'item') { p.state = 'gulp'; p.target = t.it.id; } else { p.state = 'search'; p.target = t.i; }
      const at = t.kind === 'door' ? DOORS[this.door.spot] : t.kind === 'item' ? t.it : PROPS[t.i]; p.dir = Math.atan2(at.x - p.x, at.z - p.z);
    }
  }
  cancel(p) { if (['search', 'gulp', 'cough'].includes(p.state)) { p.state = 'free'; p.prog = 0; } }
  work(p) {
    if (p.state === 'search') {
      const o = this.props[p.target]; if (o.open) return this.cancel(p); p.prog += TICK / TUNE.search;
      if (p.prog >= 1) { o.open = true; p.state = 'free'; p.prog = 0; if (++this.opened === this.keyIn) { const spare = this.props.find((x) => !x.open && !x.item); if (spare) spare.item = o.item; o.item = 'key'; } this.emit('open', { i: p.target, id: p.id }); if (!o.item) this.emit('got', { kind: null }, [p.id]); else if (p.belly.length < TUNE.belly) this.swallow(p, o.item); else { this.drop(o.item, p.x, p.z, -Math.sin(p.dir) * 2, -Math.cos(p.dir) * 2); this.emit('full', {}, [p.id]); } o.item = null; }
    } else if (p.state === 'gulp') {
      const it = this.items.find((i) => i.id === p.target); if (!it || near(p, it) > 1.5) return this.cancel(p); p.prog += TICK / TUNE.gulp;
      if (p.prog >= 1) { this.items.splice(this.items.indexOf(it), 1); p.state = 'free'; p.prog = 0; this.swallow(p, it.kind); if (it.kind === 'key') this.emit('keygone', { id: p.id }); }
    } else if (p.state === 'cough') {
      if (p.belly.includes('key')) { this.door.prog += TICK / TUNE.cough; p.prog = this.door.prog; if (this.door.prog >= 1) { p.prog = 0; this.unlock(p); } return; }
      p.prog += TICK / TUNE.fake; if (p.prog < 1) return; p.prog = 0; p.state = 'free';
      // Anyone may cough at the door. It is a perfectly good lie.
      const k = p.belly.pop(); this.emit('fake', { id: p.id, kind: k || null }); if (k) this.drop(k, p.x, p.z, -Math.sin(p.dir) * 3, -Math.cos(p.dir) * 3); p.cool = 0.6; p.stats.fooled++;
    }
  }
  unlock(p) { p.belly.splice(p.belly.indexOf('key'), 1); this.door.open = true; this.winner = p.id; p.score += 3; p.stats.opened++; this.phase = 'dive'; this.t = TUNE.dive; this.emit('unlock', { id: p.id }); this.leave(p, true); }
  leave(p, first) { this.letGo(p); this.empty(p, 1.5); p.state = 'out'; if (!first) { p.score += 1; this.emit('dive', { id: p.id }); } }

  // ---- one tick ----
  step() {
    const live = this.phase === 'play' || this.phase === 'dive' || this.phase === 'lobby';
    if (this.phase === 'intro' && (this.t -= TICK) <= 0) { this.phase = 'play'; this.emit('go'); }
    if (this.phase === 'result' && (this.t -= TICK) <= 0) { if (this.round >= this.rounds) { this.phase = 'final'; this.emit('final'); } else this.begin(); }
    for (const p of this.all()) {
      let turns = [null];
      if (p.bot) { if (live && !['out', 'watch'].includes(p.state)) turns = [think(this, p)]; }
      else { const n = p.queue.length > 4 ? 2 : 1; turns = p.queue.splice(0, n); if (!turns.length) turns = [null]; }
      let first = true; for (const i of turns) { this.stepPlayer(p, i, live, first); first = false; }
    }
    this.crowd(); this.moveItems();
    if (this.phase === 'play') this.stepRound(); else if (this.phase === 'dive') this.stepDive();
  }
  stepPlayer(p, inp, live, first) {
    if (inp?.s) p.ack = inp.s;
    if (['out', 'watch'].includes(p.state)) return; if (!live) { p.vx = p.vz = 0; if (inp) p.prev = inp.b; return; }
    if (first) { p.cool = Math.max(0, p.cool - TICK); p.safe = Math.max(0, p.safe - TICK); p.firm = Math.max(0, (p.firm || 0) - TICK); if (p.fly) p.fly = Math.max(0, p.fly - TICK); }
    if (inp) this.act(p, inp.b);
    if (['out', 'watch'].includes(p.state)) return;
    if (p.state === 'free' && inp) { const sneak = inp.b & BTN.sneak; walk(p, inp.x, inp.z, sneak ? TUNE.sneak : TUNE.run); if (first) this.jingle(p, sneak); }
    else if (p.state === 'hold') { if (inp) walk(p, inp.x, inp.z, TUNE.carry); if (first) this.shaking(p); }
    else if (p.state === 'stun' && first) {
      p.vx *= 0.9; p.vz *= 0.9; p.x += p.vx * TICK; p.z += p.vz * TICK; if (settle(p)) { p.vx *= 0.6; p.vz *= 0.6; }
      if (p.fly) for (const q of this.all()) if (q !== p && !['out', 'watch', 'held', 'stun'].includes(q.state) && near(p, q) < 0.95) { this.stun(q, TUNE.shoveStun, p.vx * 0.7, p.vz * 0.7); this.emit('hit', { id: q.id, by: p.id }); }
      if ((p.time -= TICK) <= 0) { p.state = 'free'; p.firm = TUNE.firm; p.vx = p.vz = 0; }
    } else if (first) { p.vx = p.vz = 0; this.work(p); }
  }
  shaking(p) {
    const q = this.players.get(p.other); if (!q) { p.state = 'free'; return; }
    q.x = p.x + Math.sin(p.dir) * 0.75; q.z = p.z + Math.cos(p.dir) * 0.75; q.x = Math.max(-7.4, Math.min(7.4, q.x)); q.z = Math.max(-5.4, Math.min(5.4, q.z)); q.dir = p.dir; q.vx = p.vx; q.vz = p.vz;
    q.esc = Math.max(0, q.esc - TUNE.wriggleDecay * TICK); if (this.phase !== 'lobby') p.prog += TICK / TUNE.shake;
    if (q.esc >= 1) { this.letGo(p); q.safe = TUNE.safe; this.stun(p, TUNE.fumble); this.emit('free', { id: q.id, by: p.id }); return; }
    if (p.prog >= 1) { this.letGo(p); settle(q); const had = this.empty(q); this.stun(q, TUNE.dizzy); q.safe = TUNE.safe; p.cool = 0.3; p.stats.shaken++; this.emit('shaken', { id: q.id, by: p.id, n: had.length, key: had.includes('key') }); }
  }
  jingle(p, sneak) {
    if (this.phase !== 'play' || sneak || Math.hypot(p.vx, p.vz) < 2.5 || !p.belly.some((k) => k === 'key' || k === 'bell')) return;
    if ((p.jing -= TICK) > 0) return; p.jing = TUNE.jingleEvery; const to = this.all().filter((q) => q !== p && near(p, q) < TUNE.jingleRange); if (to.length) this.emit('jingle', { x: +p.x.toFixed(1), z: +p.z.toFixed(1) }, to.map((q) => q.id));
    for (const q of to) if (q.bot) q.brain.heard = { id: p.id, at: this.clock };
    this.emit('jingle', { x: p.x, z: p.z }, [p.id]);
  }
  crowd() { const a = this.all().filter((p) => ['free', 'hold', 'search', 'cough', 'gulp'].includes(p.state)); for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const d = near(a[i], a[j]); if (d >= R * 1.8 || d < 1e-6) continue; const k = (R * 1.8 - d) * 0.25; const [x, z] = [(a[i].x - a[j].x) / d, (a[i].z - a[j].z) / d]; for (const [p, s] of [[a[i], 1], [a[j], -1]]) if (['free', 'hold'].includes(p.state)) { p.x += x * k * s; p.z += z * k * s; settle(p); } } }
  moveItems() {
    for (const it of this.items) {
      if (it.y > 0 || it.vy > 0) { it.vy -= 14 * TICK; it.y += it.vy * TICK; if (it.y <= 0) { it.y = 0; it.vy = Math.abs(it.vy) > 2 ? -it.vy * 0.4 : 0; } } const f = it.y > 0.05 ? 0.995 : 0.9; it.vx *= f; it.vz *= f; it.x += it.vx * TICK; it.z += it.vz * TICK;
      it.nx = it.nz = 0; if (settle(it, 0.25)) { const d = it.vx * it.nx + it.vz * it.nz; if (d < 0) { it.vx -= 1.6 * d * it.nx; it.vz -= 1.6 * d * it.nz; } }
      if (it.hot > 0) { it.hot -= TICK; const q = this.all().find((x) => x.id !== it.by && !['out', 'watch', 'held'].includes(x.state) && near(x, it) < 0.7); if (q) { it.hot = 0; this.stun(q, TUNE.spitStun, it.vx * 0.45, it.vz * 0.45); this.emit('splat', { id: q.id, by: it.by, kind: it.kind }); it.vx *= -0.2; it.vz *= -0.2; } }
    }
  }
  stepRound() {
    this.clock += TICK;
    if (!this.door && this.clock >= this.doorAt) { this.door = { spot: Math.floor(this.rng() * DOORS.length), open: false, prog: 0 }; this.emit('door', { spot: this.door.spot }); }
    if (this.glow() && !this.told) { this.told = true; this.emit('glow'); } if (!this.door) this.told = false;
    if (this.door && this.clock >= this.doorAt + TUNE.endAfter) this.finish('time');
  }
  glow() { return !!this.door && this.clock >= this.doorAt + TUNE.glowAfter; }
  stepDive() {
    this.t -= TICK; const at = DOORS[this.door.spot]; for (const p of this.all()) if (['free', 'hold', 'stun'].includes(p.state) && near(p, at) < 0.95) this.leave(p);
    const inside = this.all().filter((p) => !['out', 'watch'].includes(p.state)); if (this.t <= 0 || !inside.length || (inside.length === 1 && this.all().length > 2)) this.finish('open');
  }

  // ---- what everyone is told ----
  left() { return this.phase === 'play' ? (this.door ? this.doorAt + TUNE.endAfter : this.doorAt) - this.clock : Math.max(0, this.t); }
  world() {
    const g = this.phase === 'play' && this.glow(); const f = (n) => Math.round(n * 100) / 100;
    return { t: 'w', ph: this.phase, l: f(this.left()), d: this.door ? [this.door.spot, +this.door.open, f(this.door.prog)] : 0, o: this.props.reduce((m, p, i) => m | (p.open << i), 0),
      p: this.all().map((p) => [p.id, f(p.x), f(p.z), f(p.dir), p.state, p.state === 'cough' ? 0 : f(p.prog), f(p.esc), p.other || 0, +(p.safe > 0), +(g && p.belly.includes('key')), f(p.vx), f(p.vz)]),
      i: this.items.map((i) => [i.id, i.kind, f(i.x), f(i.z), f(i.y)]) };
  }
  info() { return { t: 'info', code: this.code, host: this.hostId, round: this.round, rounds: this.rounds, phase: this.phase, winner: this.winner ?? null, why: this.why ?? null, locked: this.locked, players: this.all().map(({ id, name, look, bot, online, score, stats }) => ({ id, name, look, bot, online, score, stats })) }; }
}
export { ITEMS };
