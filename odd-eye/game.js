// All the rules. Knows nothing about sockets: the server hands it a `send(playerId, message)`.
import { ROOMS, roomById } from './public/js/rooms.js';

export const LOOKS = ['cat', 'owl', 'fox', 'rabbit', 'crow', 'frog', 'moth', 'goat'];
const BOT_NAMES = ['Mabel', 'Otto', 'Ines', 'Rufus', 'Dot', 'Casper', 'Wilma'];
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
const PACE = { quick: 0.7, normal: 1, relaxed: 1.5 };
const TIME = { card: 5000, look: 12000, turn: 25000, debate: 70000, vote: 25000, reveal: 11000, guess: 18000, compare: 45000 };
const SCALED = new Set(['look', 'turn', 'debate', 'vote', 'guess']);

export class Table {
  constructor(code, { send, rng = Math.random, speed = 1 } = {}) {
    this.code = code;
    this.send = send;
    this.rng = rng;
    this.speed = speed; // tests shrink time with this
    this.players = new Map();
    this.hostId = null;
    this.settings = { rounds: 5, pace: 'normal', twists: true };
    this.phase = 'lobby';
    this.round = null;
    this.timers = [];
    this.endsAt = 0;
  }

  // ---- small helpers ----
  int(n) { return Math.floor(this.rng() * n); }
  pick(a) { return a[this.int(a.length)]; }
  shuffle(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = this.int(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  after(ms, fn) { this.timers.push(setTimeout(fn, ms * this.speed)); }
  clear() { this.timers.forEach(clearTimeout); this.timers = []; }
  inRound() { return this.round ? this.round.ids.map((id) => this.players.get(id)).filter(Boolean) : []; }
  humans(list = [...this.players.values()]) { return list.filter((p) => !p.bot && p.online); }

  // ---- people ----
  addPlayer(id, { name, look, bot = false }) {
    if (this.players.size >= MAX_PLAYERS) return 'This table is full. Eight is the limit.';
    const used = new Set([...this.players.values()].map((p) => p.look));
    if (!LOOKS.includes(look) || used.has(look)) look = LOOKS.find((l) => !used.has(l));
    let clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Stranger';
    const names = new Set([...this.players.values()].map((p) => p.name.toLowerCase()));
    for (let i = 2, stem = clean.slice(0, 12); names.has(clean.toLowerCase()); i++) clean = `${stem} ${i}`;
    this.players.set(id, { id, name: clean, look, bot, online: true, score: 0, stats: { watched: 0, escaped: 0, caught: 0 } });
    if (!this.hostId && !bot) this.hostId = id;
    this.sync();
    return null;
  }
  addBot() {
    const taken = new Set([...this.players.values()].map((p) => p.name));
    return this.addPlayer('bot-' + this.int(1e9).toString(36), { name: BOT_NAMES.find((n) => !taken.has(n)) || 'Bot', bot: true });
  }
  setOnline(id, online) {
    const p = this.players.get(id);
    if (!p) return;
    p.online = online;
    if (!online && id === this.hostId) this.hostId = this.humans()[0]?.id ?? id;
    else if (online && !this.players.get(this.hostId)?.online) this.hostId = id;
    this.sync();
    if (!online) this.checkEarlyEnd();
  }
  removePlayer(id) {
    this.players.delete(id);
    if (id === this.hostId) this.hostId = this.humans()[0]?.id ?? null;
    if (this.round) {
      const r = this.round;
      const speaking = r.queue[r.turn] === id;
      r.ids = r.ids.filter((x) => x !== id);
      if (this.phase === 'turn' && speaking) { this.sync(); return this.nextTurn(); }
    }
    this.sync();
    this.checkEarlyEnd();
  }

  // ---- messages from players ----
  handle(id, m) {
    const p = this.players.get(id);
    if (!p || !m || typeof m !== 'object') return;
    const host = id === this.hostId;
    const r = this.round;
    const playing = r?.ids.includes(id);
    const talking = this.phase === 'turn' || this.phase === 'debate';
    switch (m.t) {
      case 'settings': {
        if (!host || this.phase !== 'lobby') return;
        const s = m.settings || {};
        if ([3, 5, 8].includes(s.rounds)) this.settings.rounds = s.rounds;
        if (Object.hasOwn(PACE, s.pace)) this.settings.pace = s.pace;
        if (typeof s.twists === 'boolean') this.settings.twists = s.twists;
        return this.sync();
      }
      case 'look': {
        if (this.phase !== 'lobby' || !LOOKS.includes(m.look)) return;
        if ([...this.players.values()].some((q) => q.look === m.look)) return;
        p.look = m.look;
        return this.sync();
      }
      case 'addBot': if (host && this.phase === 'lobby') this.addBot(); return;
      case 'kick': if (host && this.phase === 'lobby' && m.id !== id) { this.send(m.id, { t: 'kicked' }); this.removePlayer(m.id); } return;
      case 'start': if (host && (this.phase === 'lobby' || this.phase === 'final')) this.start(); return;
      case 'lobby': if (host && this.phase === 'final') { this.clear(); this.phase = 'lobby'; this.round = null; this.sync(); } return;
      case 'next': if (host && this.phase === 'compare') this.nextRound(); return;
      case 'gaze':
        if (!playing || !talking || m.id === id || (m.id && !r.ids.includes(m.id))) return;
        if (m.id && r.gaze[id] !== m.id) { const q = this.players.get(m.id); if (q) q.stats.watched++; }
        r.gaze[id] = m.id || null;
        return this.sync();
      case 'say': {
        if (!playing || !talking) return;
        const mine = this.phase === 'turn' && r.queue[r.turn] === id;
        if (this.phase === 'turn' && !mine) return;
        if (!this.speak(id, m)) return;
        return mine ? this.nextTurn() : this.sync();
      }
      case 'done': if (this.phase === 'turn' && r.queue[r.turn] === id) this.nextTurn(); return;
      case 'callVote':
        if (!playing || this.phase !== 'debate') return;
        r.ready.add(id); this.sync(); return this.checkEarlyEnd();
      case 'vote':
        if (!playing || this.phase !== 'vote' || m.id === id || (m.id !== 'nobody' && !r.ids.includes(m.id))) return;
        r.votes[id] = m.id; this.sync(); return this.checkEarlyEnd();
      case 'guess':
        if (this.phase !== 'guess' || !r.odds.includes(id) || r.guesses[id] || !Object.hasOwn(roomById[r.room].details, m.key)) return;
        r.guesses[id] = m.key; this.sync(); return this.checkEarlyEnd();
    }
  }

  // A line is either free text, or a "point at something" claim: { key, val } where val may be a lie.
  speak(id, m) {
    const r = this.round;
    const d = Object.hasOwn(roomById[r.room].details, m.key ?? '') ? roomById[r.room].details[m.key] : null;
    let text;
    if (d && Object.hasOwn(d.opts, m.val ?? '')) { text = d.opts[m.val]; r.claims.push({ id, key: m.key, val: m.val }); }
    else if (d) text = this.pick(d.vague);
    else text = String(m.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!text) return false;
    r.log.push({ id, text });
    if (r.log.length > 80) r.log.shift();
    return true;
  }

  // ---- flow ----
  phaseTo(name, next) {
    this.clear();
    this.phase = name;
    const ms = TIME[name] * (SCALED.has(name) ? PACE[this.settings.pace] : 1);
    this.endsAt = Date.now() + ms * this.speed;
    this.phaseMs = ms * this.speed;
    this.after(ms, next);
    this.sync();
  }

  start() {
    if (this.players.size < MIN_PLAYERS) return;
    for (const p of this.players.values()) { p.score = 0; p.stats = { watched: 0, escaped: 0, caught: 0 }; }
    this.deck = [];
    this.n = 0;
    this.lastTwist = null;
    this.nextRound();
  }

  chooseTwist(count) {
    if (this.n === 1 || !this.settings.twists || this.rng() > 0.6) return null;
    const pool = ['nobody', 'shift', 'dark', ...(count >= 5 ? ['twins'] : [])].filter((t) => t !== this.lastTwist);
    return this.pick(pool);
  }

  nextRound() {
    this.clear();
    for (const p of [...this.players.values()]) if (!p.online) this.players.delete(p.id);
    if (this.players.size < MIN_PLAYERS || this.n >= this.settings.rounds) return this.finish();
    this.n++;
    if (!this.deck.length) this.deck = this.shuffle(ROOMS.map((x) => x.id)).sort((a, b) => (a === this.round?.room) - (b === this.round?.room));
    const room = this.deck.shift();
    const details = roomById[room].details;
    const ids = this.shuffle([...this.players.keys()]);
    const twist = this.chooseTwist(ids.length);
    this.lastTwist = twist;

    const truth = Object.fromEntries(Object.entries(details).map(([k, d]) => [k, this.pick(Object.keys(d.opts))]));
    const diffs = twist === 'nobody' ? [] : this.shuffle(Object.keys(details)).slice(0, 3);
    const wrong = { ...truth };
    for (const k of diffs) wrong[k] = this.pick(Object.keys(details[k].opts).filter((o) => o !== truth[k]));
    const odds = twist === 'nobody' ? [] : this.shuffle(ids).slice(0, twist === 'twins' ? 2 : 1);
    const laps = ids.length <= 5 ? 2 : 1;
    this.round = {
      room, twist, truth, wrong, diffs, odds, ids,
      queue: Array(laps).fill(ids).flat(), turn: -1,
      log: [], claims: [], gaze: {}, ready: new Set(), votes: {}, guesses: {}, points: {},
    };
    this.phaseTo('card', () => this.phaseTo('look', () => this.nextTurn()));
  }

  nextTurn() {
    const r = this.round;
    do r.turn++; while (r.turn < r.queue.length && !this.players.get(r.queue[r.turn])?.online);
    if (r.turn >= r.queue.length) return this.debate();
    this.phaseTo('turn', () => this.nextTurn());
    const p = this.players.get(r.queue[r.turn]);
    if (p.bot) this.after(3000 + this.rng() * 3000, () => { this.botSpeak(p.id); this.nextTurn(); });
  }

  debate() {
    const r = this.round;
    if (r.twist === 'shift') {
      const key = this.pick(Object.keys(r.truth).filter((k) => !r.diffs.includes(k)));
      const val = this.pick(Object.keys(roomById[r.room].details[key].opts).filter((o) => o !== r.truth[key]));
      r.truth[key] = val; r.wrong[key] = val; r.shifted = key;
      r.claims = r.claims.filter((c) => c.key !== key);
      r.log.push({ id: null, text: 'The lights flickered. Something in the room has changed.' });
    }
    this.phaseTo('debate', () => this.vote());
    for (const b of this.inRound().filter((p) => p.bot)) {
      this.after(3000 + this.rng() * 9000, () => { r.gaze[b.id] = this.suspect(b.id); this.sync(); });
      if (this.rng() < 0.6) this.after(8000 + this.rng() * 18000, () => {
        const who = this.players.get(this.suspect(b.id));
        if (!who) return;
        r.log.push({ id: b.id, text: this.pick([`${who.name}, say that again?`, `I do not trust ${who.name}.`, `That is not what I see, ${who.name}.`, `${who.name} is being vague.`]) });
        this.sync();
      });
    }
  }

  vote() {
    this.phaseTo('vote', () => this.reveal());
    for (const b of this.inRound().filter((p) => p.bot)) this.after(3000 + this.rng() * 7000, () => {
      const any = this.suspicion(b.id).length;
      this.round.votes[b.id] = any || this.rng() < 0.6 ? this.suspect(b.id) : 'nobody';
      this.sync(); this.checkEarlyEnd();
    });
  }

  reveal() {
    const r = this.round;
    const tally = {};
    for (const v of Object.values(r.votes)) tally[v] = (tally[v] || 0) + 1;
    const top = Math.max(0, ...Object.values(tally));
    const leaders = Object.keys(tally).filter((k) => tally[k] === top);
    r.accused = leaders.length === 1 ? leaders[0] : null; // a tie saves everyone
    const give = (id, n, why) => { (r.points[id] ||= []).push({ n, why }); const p = this.players.get(id); if (p) p.score += n; };
    for (const [id, v] of Object.entries(r.votes)) {
      if (r.odds.length ? r.odds.includes(v) : v === 'nobody') { give(id, 1, r.odds.length ? 'Caught the odd eye' : 'Knew nobody was odd'); const p = this.players.get(id); if (p) p.stats.caught++; }
    }
    for (const id of r.odds) if (r.accused !== id) { give(id, 2, 'Got away with it'); const p = this.players.get(id); if (p) p.stats.escaped++; }
    this.give = give;
    this.phaseTo('reveal', () => (r.odds.some((id) => this.players.get(id)?.online) ? this.guess() : this.compare()));
  }

  guess() {
    this.phaseTo('guess', () => this.compare());
    for (const id of this.round.odds.filter((x) => this.players.get(x)?.bot)) this.after(3500 + this.rng() * 2500, () => {
      const r = this.round;
      const clash = r.claims.filter((c) => c.id !== id && c.val !== r.wrong[c.key]).map((c) => c.key);
      r.guesses[id] = this.pick(clash.length ? clash : Object.keys(r.truth));
      this.sync(); this.checkEarlyEnd();
    });
  }

  compare() {
    const r = this.round;
    for (const [id, key] of Object.entries(r.guesses)) if (r.diffs.includes(key)) this.give(id, 1, 'Named a wrong detail');
    this.phaseTo('compare', () => this.nextRound());
  }

  finish() { this.clear(); this.phase = 'final'; this.endsAt = 0; this.sync(); }

  // Skip the rest of a timer once everybody who can act has acted.
  checkEarlyEnd() {
    const r = this.round;
    if (!r) return;
    const here = this.inRound().filter((p) => p.online);
    if (this.phase === 'turn' && !this.players.get(r.queue[r.turn])?.online) return this.nextTurn();
    if (this.phase === 'debate') { const h = this.humans(here); if (h.length && h.filter((p) => r.ready.has(p.id)).length > h.length / 2) this.vote(); }
    else if (this.phase === 'vote' && here.length && here.every((p) => r.votes[p.id])) { this.clear(); this.after(900, () => this.reveal()); }
    else if (this.phase === 'guess' && r.odds.every((id) => r.guesses[id] || !this.players.get(id)?.online)) { this.clear(); this.after(1400, () => this.compare()); }
  }

  // ---- bots: they only use what they can see and what has been claimed ----
  viewOf(id) { const r = this.round; return r.odds.includes(id) ? r.wrong : r.truth; }
  suspicion(id) {
    const view = this.viewOf(id); const count = {};
    for (const c of this.round.claims) if (c.id !== id && view[c.key] !== c.val && this.round.ids.includes(c.id)) count[c.id] = (count[c.id] || 0) + 1;
    return Object.entries(count).sort((a, b) => b[1] - a[1]);
  }
  suspect(id) {
    const s = this.suspicion(id);
    if (s.length) return this.pick(s.filter((x) => x[1] === s[0][1]))[0];
    return this.pick(this.round.ids.filter((x) => x !== id));
  }
  botSpeak(id) {
    const r = this.round; const view = this.viewOf(id);
    const used = new Set(r.claims.map((c) => c.key));
    const keys = Object.keys(view);
    const fresh = keys.filter((k) => !used.has(k));
    // Several people disagreeing with you is a hint that the problem is you: go vague.
    const nervous = this.suspicion(id).length >= 2;
    const key = this.pick(fresh.length && this.rng() < 0.75 ? fresh : keys);
    this.speak(id, { key, val: this.rng() < (nervous ? 0.8 : 0.25) ? null : view[key] });
  }

  // ---- what each player is allowed to know ----
  snapshot(id) {
    const r = this.round;
    const shown = ['reveal', 'guess', 'compare'].includes(this.phase);
    const s = {
      t: 'state', code: this.code, phase: this.phase, you: id, hostId: this.hostId, settings: this.settings,
      msLeft: this.endsAt ? Math.max(0, this.endsAt - Date.now()) : 0, msTotal: this.phaseMs || 0,
      players: [...this.players.values()].map(({ id: pid, name, look, bot, online, score, stats }) => ({ id: pid, name, look, bot, online, score, ...(this.phase === 'final' ? { stats } : {}) })),
    };
    if (!r || this.phase === 'lobby' || this.phase === 'final') return s;
    const playing = r.ids.includes(id);
    const dark = r.twist === 'dark' && ['turn', 'debate', 'vote'].includes(this.phase);
    s.round = {
      n: this.n, total: this.settings.rounds, room: r.room, ids: r.ids, playing, dark,
      view: playing && !dark && this.phase !== 'card' ? this.viewOf(id) : null,
      shifted: !!r.shifted, speaker: this.phase === 'turn' ? r.queue[r.turn] : null,
      upNext: this.phase === 'turn' ? r.queue[r.turn + 1] ?? null : null,
      log: r.log, gaze: r.gaze, ready: [...r.ready], voted: Object.keys(r.votes), myVote: r.votes[id] ?? null,
    };
    if (shown) s.reveal = { odds: r.odds, votes: r.votes, accused: r.accused, twist: r.twist, points: r.points, guessed: Object.keys(r.guesses) };
    if (this.phase === 'compare') Object.assign(s.reveal, { truth: r.truth, wrong: r.wrong, diffs: r.diffs, guesses: r.guesses });
    return s;
  }
  sync() { for (const p of this.players.values()) if (!p.bot && p.online) this.send(p.id, this.snapshot(p.id)); }
}
