import test from 'node:test';
import assert from 'node:assert/strict';
import { Table } from '../game.js';
import { roomById } from '../public/js/rooms.js';

function setup(n = 4, bots = 0, opts = {}) {
  const inbox = {};
  const t = new Table('TEST', { send: (id, m) => { inbox[id] = m; }, speed: 1, ...opts });
  for (let i = 0; i < n; i++) t.addPlayer('p' + i, { name: 'P' + i, look: 'cat' });
  for (let i = 0; i < bots; i++) t.addBot();
  t.settings.twists = false;
  return { t, inbox };
}
const begin = (t) => { t.handle('p0', { t: 'start' }); t.phaseTo('look', () => {}); };

test('needs three players and only the host can start', () => {
  const { t } = setup(2);
  t.handle('p0', { t: 'start' }); assert.equal(t.phase, 'lobby');
  t.addPlayer('p2', { name: 'P2' });
  t.handle('p1', { t: 'start' }); assert.equal(t.phase, 'lobby');
  t.handle('p0', { t: 'start' }); assert.equal(t.phase, 'card'); t.clear();
});

test('exactly one player gets three wrong details, and nobody is told', () => {
  for (let i = 0; i < 200; i++) {
    const { t, inbox } = setup(4); begin(t);
    const r = t.round; const views = r.ids.map((id) => inbox[id].round.view);
    assert.equal(r.diffs.length, 3); assert.equal(r.odds.length, 1);
    const odd = inbox[r.odds[0]].round.view;
    assert.equal(Object.keys(odd).filter((k) => odd[k] !== r.truth[k]).length, 3);
    assert.equal(views.filter((v) => JSON.stringify(v) === JSON.stringify(r.truth)).length, 3);
    for (const id of r.ids) assert.doesNotMatch(JSON.stringify(inbox[id]), /"(odds|twist|truth|wrong|diffs|claims)"/);
    t.clear();
  }
});

test('scoring: catching earns 1, escaping earns 2, naming a detail earns 1', () => {
  const { t } = setup(4); begin(t);
  const r = t.round; const odd = r.odds[0]; const rest = r.ids.filter((x) => x !== odd);
  t.vote(); rest.forEach((id) => t.handle(id, { t: 'vote', id: odd })); t.handle(odd, { t: 'vote', id: rest[0] });
  t.reveal(); rest.forEach((id) => assert.equal(t.players.get(id).score, 1)); assert.equal(t.players.get(odd).score, 0);
  t.guess(); t.handle(rest[0], { t: 'guess', key: r.diffs[0] }); assert.deepEqual(r.guesses, {});
  t.handle(odd, { t: 'guess', key: r.diffs[0] }); t.compare(); assert.equal(t.players.get(odd).score, 1); t.clear();
});

test('a tied vote lets the odd one escape', () => {
  const { t } = setup(4); begin(t); const r = t.round; const odd = r.odds[0]; const [a, b, c] = r.ids.filter((x) => x !== odd);
  t.vote(); t.handle(a, { t: 'vote', id: odd }); t.handle(b, { t: 'vote', id: odd }); t.handle(c, { t: 'vote', id: a }); t.handle(odd, { t: 'vote', id: a });
  t.reveal(); assert.equal(t.players.get(odd).score, 2); assert.equal(t.players.get(a).score, 1); t.clear();
});

test('twists: nobody, twins, dark and shift', () => {
  const run = (twist, n = 5) => { const x = setup(n); x.t.chooseTwist = () => twist; begin(x.t); return x; };
  let { t, inbox } = run('nobody'); assert.equal(t.round.odds.length, 0);
  t.vote(); t.handle('p1', { t: 'vote', id: 'nobody' }); t.reveal(); assert.equal(t.players.get('p1').score, 1); t.clear();
  ({ t } = run('twins')); assert.equal(new Set(t.round.odds).size, 2); t.clear();
  ({ t, inbox } = run('dark')); assert.ok(inbox.p0.round.view); t.nextTurn(); assert.equal(inbox.p0.round.view, null); t.clear();
  ({ t } = run('shift')); const before = { ...t.round.truth }; t.debate(); const k = t.round.shifted;
  assert.notEqual(before[k], t.round.truth[k]); assert.equal(t.round.truth[k], t.round.wrong[k]); assert.ok(!t.round.diffs.includes(k)); t.clear();
});

test('ignores bad messages, self votes and speaking out of turn', () => {
  const { t } = setup(4); begin(t); t.nextTurn(); const r = t.round; const sp = r.queue[0]; const other = r.ids.find((x) => x !== sp);
  for (const m of [null, 1, {}, { t: 'say' }, { t: 'say', key: '__proto__', val: 'constructor' }, { t: 'vote', id: 'x' }, { t: 'guess', key: 'constructor' }, { t: 'settings', settings: { pace: 'constructor' } }]) t.handle(other, m);
  t.handle(other, { t: 'say', text: 'hey' }); assert.equal(r.log.length, 0);
  const key = Object.keys(roomById[r.room].details)[0];
  t.handle(sp, { t: 'say', key, val: 'constructor' }); assert.equal(r.log.length, 1); assert.equal(typeof r.log[0].text, 'string'); assert.equal(r.turn, 1);
  t.vote(); t.handle('p0', { t: 'vote', id: 'p0' }); assert.deepEqual(r.votes, {}); t.clear();
});

test('leaving mid-round never strands the table', () => {
  const { t } = setup(4); begin(t); t.nextTurn(); const sp = t.round.queue[0];
  t.setOnline(sp, false); assert.notEqual(t.round.queue[t.round.turn], sp);
  t.setOnline('p0', false); assert.notEqual(t.hostId, 'p0'); t.clear();
  const b = setup(4); begin(b.t); b.t.nextTurn(); b.t.removePlayer(b.t.round.queue[0]); assert.equal(b.t.phase, 'turn'); assert.ok(b.t.players.has(b.t.round.queue[b.t.round.turn])); b.t.clear();
});

test('a full game with bots runs from start to finish by itself', async () => {
  for (const [n, bots] of [[1, 2], [1, 7]]) {
    const { t } = setup(n, bots, { speed: 0.0008 }); t.settings.twists = true; t.settings.rounds = 8;
    t.handle('p0', { t: 'start' });
    const until = Date.now() + 20000;
    while (t.phase !== 'final' && Date.now() < until) await new Promise((r) => setTimeout(r, 20));
    assert.equal(t.phase, 'final'); assert.equal(t.n, 8);
    assert.ok([...t.players.values()].some((p) => p.score > 0));
  }
});
