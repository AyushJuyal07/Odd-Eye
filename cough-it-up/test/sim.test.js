import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../sim.js';
import { route } from '../bots.js';
import { BTN, DOORS, PROPS, TICK, TUNE, SOLIDS, R, ROOM, settle } from '../public/js/shared.js';

const seeded = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5 | 0), ((s ^ (s >>> 14)) >>> 0) / 4294967296);
function start(n = 3, seed = 1) { const g = new Game('TEST', { rng: seeded(seed) }); for (let i = 0; i < n; i++) g.add('p' + i, { name: 'P' + i }); g.command('p0', { t: 'start' }); while (g.phase === 'intro') g.step(); return { g, p: (i) => g.players.get('p' + i) }; }
const press = (g, p, b, x = 0, z = 0, secs = 0) => { for (let i = 0; i < Math.max(1, Math.round(secs / TICK)); i++) { p.queue.push({ s: 0, x, z, b }); g.step(); } };
const put = (a, x, z, dir = 0) => Object.assign(a, { x, z, dir, vx: 0, vz: 0 });
const seen = (g, e) => g.events.some((x) => x.e === e);

test('every prop and door can be reached', () => {
  for (const t of [...PROPS, ...DOORS]) { assert.ok(route(0, 1, t.x, t.z).length, t.id || t.side); }
  for (const d of DOORS) { const o = { x: d.x, z: d.z }; settle(o); assert.ok(Math.hypot(o.x - d.x, o.z - d.z) < 0.5, 'door ' + d.side + ' is blocked'); }
});

test('searching swallows what is there, and only you are told what', () => {
  const { g, p } = start(); g.keyIn = 1; const o = PROPS[8]; put(p(0), o.x, o.z); settle(p(0)); put(p(1), 0, 1); g.events = [];
  press(g, p(0), 0); press(g, p(0), BTN.use, 0, 0, TUNE.search + 0.1); assert.deepEqual(p(0).belly, ['key']);
  const got = g.events.find((e) => e.e === 'got'); assert.deepEqual(got.to, ['p0']); assert.ok(seen(g, 'gulp'));
  assert.doesNotMatch(JSON.stringify([g.world(), g.info(), g.events.filter((e) => !e.to)]), /"key"/);
});

test('shaking somebody empties them, wriggling gets away', () => {
  const { g, p } = start(); put(p(0), 0, 1, 0); put(p(1), 0, 1.9); put(p(2), 5, 4); p(1).belly = ['duck', 'key'];
  press(g, p(0), BTN.grab); assert.equal(p(1).state, 'held'); press(g, p(0), 0, 0, 0, TUNE.shake + 0.1);
  assert.deepEqual(p(1).belly, []); assert.equal(g.items.length, 2); assert.equal(p(1).state, 'stun'); assert.ok(p(1).safe > 0);
  p(1).state = 'free'; press(g, p(0), 0, 0, 0, 0.6); put(p(0), 0, 1, 0); put(p(1), 0, 1.9); press(g, p(0), BTN.grab); assert.equal(p(0).state, 'free', 'cannot grab someone twice in a row');
  p(1).safe = 0; p(0).cool = 0; press(g, p(0), 0); press(g, p(0), BTN.grab); assert.equal(p(0).state, 'hold');
  for (let i = 0; i < 40 && p(0).state === 'hold'; i++) { p(1).queue.push({ s: 0, x: 0, z: 0, b: i % 2 ? BTN.shove : 0 }); g.step(); } assert.equal(p(0).state, 'stun'); assert.equal(p(1).state, 'free');
});

test('a friend can knock you loose', () => {
  const { g, p } = start(); put(p(0), 0, 1, 0); put(p(1), 0, 1.9); put(p(2), -0.9, 1, Math.PI / 2); press(g, p(0), BTN.grab); press(g, p(2), BTN.shove);
  assert.equal(p(0).state, 'stun'); assert.equal(p(1).state, 'free'); assert.equal(p(1).other, null);
});

test('spat junk knocks people over, and the key is spat last', () => {
  const { g, p } = start(); put(p(0), -5, 3.4, Math.PI / 2); put(p(1), -3, 3.4); put(p(2), 6, 4); p(0).belly = ['key', 'duck']; press(g, p(0), BTN.spit); assert.deepEqual(p(0).belly, ['key']); press(g, p(0), 0, 0, 0, 0.5); assert.ok(seen(g, 'splat'));
});

test('only the key opens the door, and lying costs you nothing but time', () => {
  const { g, p } = start(); g.clock = g.doorAt; g.step(); assert.ok(g.door); const d = DOORS[g.door.spot]; put(p(0), d.x, d.z); p(0).belly = ['sock'];
  press(g, p(0), BTN.use, 0, 0, TUNE.fake + 0.1); assert.ok(seen(g, 'fake')); assert.equal(g.phase, 'play');
  p(0).belly = ['key']; press(g, p(0), 0, 0, 0, 0.7); press(g, p(0), BTN.use, 0, 0, 2); p(0).belly = []; put(p(0), 0, 1); put(p(1), d.x, d.z); p(1).belly = ['key']; press(g, p(1), 0); press(g, p(1), BTN.use, 0, 0, TUNE.cough - 2.2); assert.equal(g.phase, 'play'); press(g, p(1), BTN.use, 0, 0, 0.4); assert.equal(g.phase, 'dive', 'the lock remembers earlier coughs'); assert.equal(p(1).score, 3); assert.equal(p(0).score, 0); put(p(0), d.x, d.z); g.step(); assert.equal(p(0).score, 1); assert.equal(g.phase, 'result'); assert.deepEqual(g.locked, ['p2']);
});

test('a key lying by the door can be picked up', () => {
  const { g, p } = start(); g.clock = g.doorAt; g.step(); const d = DOORS[g.door.spot]; put(p(0), d.x, d.z); g.items.push({ id: 99, kind: 'key', x: d.x, z: d.z, y: 0, vx: 0, vz: 0, vy: 0, hot: 0 });
  press(g, p(0), 0); press(g, p(0), BTN.use, 0, 0, TUNE.gulp + 0.1); assert.deepEqual(p(0).belly, ['key']); press(g, p(0), 0); press(g, p(0), BTN.use); assert.equal(p(0).state, 'cough');
});

test('bad input is harmless', () => {
  const { g, p } = start(); for (const m of [{}, { t: 'x' }, { t: 'kick' }, { t: 'start' }]) g.command('p1', m); assert.equal(g.round, 1); press(g, p(0), 31, 1, 1, 1); press(g, p(0), 0, -1, 0.3, 1);
});

test('hundreds of bot rounds: nobody gets stuck, the key never vanishes, most rounds are won', () => {
  let rounds = 0, won = 0, len = 0, grabs = 0, steals = 0;
  for (let s = 1; s <= 45; s++) {
    const g = new Game('BOTS', { rng: seeded(s * 7919) }); g.add('h', { name: 'H', bot: false }); for (let i = 0; i < 2 + (s % 6); i++) g.addBot(); g.players.get('h').bot = true; g.command('h', { t: 'start' });
    let t = 0, was = ''; while (g.phase !== 'final' && t++ < 40000) {
      g.step(); for (const e of g.events) { if (e.e === 'grab') grabs++; if (e.e === 'shaken' && e.key) steals++; } g.events = [];
      if (g.phase === 'play') { len++; const keys = (g.opened < g.keyIn) + g.props.filter((o) => o.item === 'key').length + g.items.filter((i) => i.kind === 'key').length + g.all().reduce((n, p) => n + p.belly.filter((k) => k === 'key').length, 0); assert.equal(keys, 1); }
      for (const p of g.all()) { assert.ok(Number.isFinite(p.x + p.z) && Math.abs(p.x) < ROOM.w / 2 && Math.abs(p.z) < ROOM.d / 2); if (p.other) assert.equal(g.players.get(p.other).other, p.id); if (p.state === 'free') assert.ok(!SOLIDS.some(([a, b, c, d]) => p.x > a + 0.1 && p.x < b - 0.1 && p.z > c + 0.1 && p.z < d - 0.1)); }
      if (g.phase === 'result' && was !== 'result') { rounds++; if (g.why === 'open') won++; } was = g.phase;
    } assert.equal(g.phase, 'final');
  }
  console.log(`# ${rounds} rounds, ${Math.round((won / rounds) * 100)}% ended with an open door, average ${Math.round((len * TICK) / rounds)}s, ${(grabs / rounds).toFixed(1)} grabs and ${(steals / rounds).toFixed(1)} key steals a round`);
  assert.ok(won / rounds > 0.75);
});
