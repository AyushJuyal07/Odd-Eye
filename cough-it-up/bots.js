// Bots press the same buttons as people, and only know what a person standing there would know.
import { ROOM, SOLIDS, R, BTN, PROPS, DOORS, TUNE, TICK } from './public/js/shared.js';

// ---- finding a way round the furniture, on a half-metre grid ----
const S = 0.5, GW = Math.round(ROOM.w / S), GD = Math.round(ROOM.d / S);
const at = (i) => [((i % GW) + 0.5) * S - ROOM.w / 2, (Math.floor(i / GW) + 0.5) * S - ROOM.d / 2];
const OPEN = Array.from({ length: GW * GD }, (_, i) => { const [x, z] = at(i); if (Math.abs(x) > ROOM.w / 2 - R - 0.1 || Math.abs(z) > ROOM.d / 2 - R - 0.1) return false; return !SOLIDS.some(([a, b, c, d]) => x > a - R * 0.8 && x < b + R * 0.8 && z > c - R * 0.8 && z < d + R * 0.8); });
const cell = (x, z) => { let best = 0, far = 1e9; for (let i = 0; i < OPEN.length; i++) if (OPEN[i]) { const [a, b] = at(i); const d = (a - x) ** 2 + (b - z) ** 2; if (d < far) { far = d; best = i; } } return best; };
export function route(x, z, tx, tz) {
  const from = cell(tx, tz), to = cell(x, z); const back = new Int32Array(OPEN.length).fill(-1); back[from] = from; const q = [from];
  for (let h = 0; h < q.length && back[to] < 0; h++) { const i = q[h], c = i % GW; for (const j of [c ? i - 1 : -1, c < GW - 1 ? i + 1 : -1, i - GW, i + GW]) if (j >= 0 && j < OPEN.length && OPEN[j] && back[j] < 0) { back[j] = i; q.push(j); } }
  if (back[to] < 0) return []; const path = []; for (let i = to; i !== from; i = back[i]) path.push(at(back[i])); return path;
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function think(g, p) {
  const m = p.brain; const rng = g.rng; const out = { x: 0, z: 0, b: 0 }; const others = g.all().filter((q) => q !== p && !['out', 'watch'].includes(q.state));
  m.n = (m.n || 0) + 1;
  const tap = (b) => { if (!(p.prev & b)) out.b |= b; };
  const go = (t, stop = 0.25) => {
    const d = dist(p, t); if (d < stop) return true;
    if (!m.path || m.n > m.again || Math.hypot(t.x - m.tx, t.z - m.tz) > 0.8) { m.path = route(p.x, p.z, t.x, t.z); m.tx = t.x; m.tz = t.z; m.again = m.n + 24; }
    while (m.path.length && Math.hypot(m.path[0][0] - p.x, m.path[0][1] - p.z) < 0.45) m.path.shift();
    const [x, z] = m.path.length > 1 ? m.path[0] : [t.x, t.z]; const l = Math.hypot(x - p.x, z - p.z) || 1; out.x = (x - p.x) / l; out.z = (z - p.z) / l; return false;
  };
  if (p.state === 'held') { if (rng() < 5 * 2 * TICK) tap(BTN.shove); return out; }
  if (p.state === 'hold') { if (g.phase === 'lobby' && rng() < 0.02) tap(BTN.shove); else { out.x = Math.sin(m.n / 20); out.z = Math.cos(m.n / 26); } return out; }
  if (p.state === 'stun') return out;
  if (g.phase === 'lobby') { // mucking about while people arrive
    if (!m.to || m.n > m.until) { m.to = { x: rng() * 12 - 6, z: rng() * 8 - 4 }; m.until = m.n + 60 + rng() * 120; } go(m.to, 0.6); if (rng() < 0.012 && others.some((q) => dist(p, q) < 1.2)) tap(BTN.shove); return out;
  }
  const door = g.door && DOORS[g.door.spot];
  if (g.phase === 'dive') { if ((m.late ??= rng() * 1.2) > TUNE.dive - g.t) return out; go(door, 0.1); return out; }
  if (g.phase !== 'play') return out;
  const face = (q) => { const l = dist(p, q) || 1; out.x = (q.x - p.x) / l; out.z = (q.z - p.z) / l; };
  const attack = (q, how) => { if (dist(p, q) < TUNE.reach - 0.15) { face(q); if (p.cool <= 0 && rng() < 0.25) tap(how); } else go(q, 0.4); };
  const mine = p.belly.includes('key');
  if (p.state === 'gulp' || p.state === 'search') { out.b |= BTN.use; return out; }

  const loose = g.items.find((i) => i.kind === 'key'); // everybody can see it on the floor
  if (loose && p.belly.length < TUNE.belly) { if (loose.y < 0.4 && dist(p, loose) < 0.95) tap(BTN.use); else go(loose, 0.3); return out; }
  if (loose) { tap(BTN.spit); return out; }
  if (p.state === 'cough') { const thug = others.find((q) => dist(p, q) < 1.5 && q.state === 'free'); if (!thug || p.cool > 0 || rng() < 0.97) out.b |= BTN.use; else { face(thug); tap(BTN.shove); } return out; }
  if (mine && door) { if (dist(p, door) < TUNE.doorReach - 0.3) { const thug = others.find((q) => dist(p, q) < 1.6 && q.state === 'free'); if (thug && p.cool <= 0 && rng() < 0.3) { face(thug); tap(BTN.shove); } else tap(BTN.use); } else go(door, 0.4); return out; }
  // Somebody is coughing at the door: stop them. A glowing belly settles any argument.
  const cougher = others.find((q) => q.state === 'cough'); const lit = g.glow() && others.find((q) => q.belly.includes('key'));
  const mark = lit || cougher; if (mark && (m.n > (m.wake ??= m.n + 15 + rng() * 50))) { if (mark.state === 'held') go(mark, 1.6); else attack(mark, mark.safe > 0 || rng() < 0.5 ? BTN.shove : BTN.grab); return out; } if (!mark) m.wake = null;
  if (m.heard && g.clock - m.heard.at < 0.1 && !mine && !m.prey && rng() < 0.12) { m.prey = m.heard.id; m.quit = g.clock + 7; }
  if (!m.prey && !mine && rng() < 0.0012) { m.prey = g.pick(others)?.id; m.quit = g.clock + 6; }
  const prey = m.prey && others.find((q) => q.id === m.prey);
  if (prey && g.clock < m.quit && prey.safe <= 0 && !['held', 'hold'].includes(prey.state)) { attack(prey, BTN.grab); return out; } m.prey = null;
  const shut = PROPS.map((o, i) => i).filter((i) => !g.props[i].open);
  if (shut.length && !(mine && rng() < 0.002)) {
    if (m.prop == null || g.props[m.prop].open || m.n > m.bored) { m.prop = g.pick(shut.sort((a, b) => dist(p, PROPS[a]) - dist(p, PROPS[b])).slice(0, 3)); m.bored = m.n + 260; }
    const o = PROPS[m.prop]; const use = g.useTarget(p); if (use?.kind === 'prop' && use.i === m.prop) tap(BTN.use); else go(o, 0.2); return out;
  }
  // Nothing left to search: look innocent. Key holders keep their distance, and sometimes tiptoe.
  if (!m.to || m.n > m.until || dist(p, m.to) < 0.7) { m.to = { x: rng() * 12 - 6, z: rng() * 8 - 4 }; m.until = m.n + 90; m.soft = mine && rng() < 0.6; }
  go(m.to, 0.6); if (m.soft) out.b |= BTN.sneak; return out;
}
