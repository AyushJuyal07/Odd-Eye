// Draws the room and everyone in it. It is given snapshots from the server and makes them look silly.
import { T, Kit, mat, glow } from './kit.js';
import { critter } from './critters.js';
import { buildRoom, buildDoor, buildItem } from './room.js';
import { ROOM, DOORS, PROPS } from './shared.js';

const TOUCH = matchMedia('(hover: none)').matches; const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z); const lerp = T.MathUtils.lerp; const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const GLOVE = { cat: '#ff8fb8', owl: '#ffab1f', fox: '#fff4e6', rabbit: '#fff0de', crow: '#8fc7ff', frog: '#d3f2a4', moth: '#ffdd98', goat: '#ff6b98' };
let gl, env, quality = TOUCH ? 1.25 : 1.5;
function renderer() {
  if (gl) return gl; gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 0.92;
  const p = new T.PMREMGenerator(gl); env = p.fromScene(new T.RoomEnvironment(), 0.04).texture; p.dispose(); return gl;
}
// Little pictures of characters and items, for menus.
const shots = {};
export function shot(kind, id) {
  if (shots[kind + id]) return shots[kind + id]; const r = renderer(), s = new T.Scene(); s.environment = env; s.add(new T.HemisphereLight('#fff', '#8a6bd0', 1.6)); const sun = new T.DirectionalLight('#fff', 2.2); sun.position.set(2, 4, 4); s.add(sun);
  const o = kind === 'look' ? critter(id).root : buildItem(id); o.rotation.y = kind === 'look' ? 0.25 : 0.5; s.add(o); const c = new T.PerspectiveCamera(30, 1, 0.1, 20); const h = kind === 'look' ? 0.58 : 0.24; c.position.set(0, h + 0.35, kind === 'look' ? 2.9 : 1.75); c.lookAt(0, h, 0);
  const size = r.getSize(new T.Vector2()), pr = r.getPixelRatio(); r.setPixelRatio(1); r.setSize(220, 220, false); r.setClearColor(0, 0); r.render(s, c); shots[kind + id] = r.domElement.toDataURL('image/png'); r.setPixelRatio(pr); r.setSize(size.x, size.y, false); return shots[kind + id];
}

export class World {
  constructor(host) {
    this.host = host; this.gl = renderer(); this.scene = new T.Scene(); this.scene.background = new T.Color('#2a1458'); this.scene.environment = env; this.scene.environmentIntensity = 0.32; this.cam = new T.PerspectiveCamera(42, 1.6, 0.1, 80);
    const { k, props } = buildRoom(); this.k = k; this.props = props; this.scene.add(k.root);
    this.scene.add(new T.HemisphereLight('#fff0dc', '#6a3a8a', 0.8)); const sun = new T.SpotLight('#ffe3b8', 235, 34, 1.05, 0.8, 1.6); sun.position.set(3.5, 11, 7); sun.target.position.set(0, 0, 0); sun.castShadow = true; sun.shadow.mapSize.setScalar(TOUCH ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4; this.scene.add(sun, sun.target); k.lamp('#ff9d5a', 14, 8, { x: 6.4, y: 2.6, z: 4.2 });
    this.people = new Map(); this.items = new Map(); this.t = 0; this.focus = V(0, 0, 0.5); this.shake = 0; this.door = null; this.busy = new Set();
    this.belly = new T.PointLight('#ffcf3a', 0, 5, 1.4); this.scene.add(this.belly);
    this.bits = Array.from({ length: 90 }, () => { const m = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), mat('#ffffff')); m.visible = false; this.scene.add(m); return { m, v: V(), life: 0 }; }); this.nextBit = 0;
    host.append(this.gl.domElement); this.kit = new Kit({}, [1, 1, 1]);
  }
  // ---- people ----
  person(id, look) {
    let p = this.people.get(id); if (p && p.look === look) return p; if (p) this.drop(id);
    const c = critter(look); const hands = [-1, 1].map((s) => { const m = new T.Mesh(new T.SphereGeometry(0.115, 16, 12), mat(GLOVE[look], { roughness: 0.6 })); m.castShadow = true; m.userData.s = s; c.root.add(m); return m; });
    const pivot = new T.Group(); c.root.remove(c.body); c.feet.forEach((f) => c.root.remove(f)); hands.forEach((h) => c.root.remove(h)); const inner = new T.Group(); inner.add(c.body, ...c.feet, ...hands); inner.position.y = -0.55; pivot.add(inner); pivot.position.y = 0.55; c.root.add(pivot);
    const stars = new T.Group(); for (let i = 0; i < 4; i++) { const s = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), glow('#ffd53a', 1.4)); s.position.set(Math.sin(i * 1.57) * 0.45, 0, Math.cos(i * 1.57) * 0.45); stars.add(s); } stars.position.y = 1.35; stars.visible = false; c.root.add(stars);
    this.scene.add(c.root); p = { id, look, c, hands, pivot, stars, x: 0, z: 0, dir: 0, vx: 0, vz: 0, st: 'free', walk: Math.random() * 6, gulp: 0, jab: 0, fly: 0, squash: 0, lift: 0, flip: 0, fresh: true, feetZ: c.feet.map((f) => f.position.z) }; this.people.set(id, p); return p;
  }
  drop(id) { const p = this.people.get(id); if (p) this.scene.remove(p.c.root); this.people.delete(id); }
  // list: [{id, look, x, z, dir, vx, vz, st, prog, other, safe, glow}] already smoothed for this frame
  setPeople(list) { const seen = new Set(); for (const q of list) { const p = this.person(q.id, q.look); seen.add(q.id); Object.assign(p, q); } for (const id of [...this.people.keys()]) if (!seen.has(id)) this.drop(id); }
  setItems(list) { const seen = new Set(); for (const [id, kind, x, z, y] of list) { seen.add(id); let it = this.items.get(id); if (!it) { const g = buildItem(kind); g.scale.setScalar(kind === 'key' ? 1.35 : 1.15); this.scene.add(g); it = { g, kind, x, z, y }; g.position.set(x, y, z); this.items.set(id, it); } Object.assign(it, { x, z, y }); } for (const [id, it] of this.items) if (!seen.has(id)) { this.scene.remove(it.g); this.items.delete(id); } }
  setProps(mask) { this.props.forEach((p, i) => { const open = !!(mask & (1 << i)); if (open && !p.was) p.pop = 1; p.was = open; }); }
  setDoor(d) { if (!d) { if (this.door) { this.k.root.remove(this.door.g); this.door = null; } return; } if (!this.door || this.door.spot !== d[0]) { if (this.door) this.k.root.remove(this.door.g); this.door = { ...buildDoor(this.k, d[0]), spot: d[0] }; } this.door.want = d[1]; this.door.prog = d[2]; }

  // ---- mess ----
  puff(x, y, z, n, colors, { up = 3, out = 2.4, size = 1, life = 0.8 } = {}) { for (let i = 0; i < n; i++) { const b = this.bits[this.nextBit = (this.nextBit + 1) % this.bits.length]; const a = Math.random() * 6.283, s = out * (0.4 + Math.random()); b.m.material = mat(colors[i % colors.length]); b.m.position.set(x, y, z); b.v.set(Math.sin(a) * s, up * (0.5 + Math.random()), Math.cos(a) * s); b.life = b.max = life * (0.7 + Math.random() * 0.6); b.size = size * (0.6 + Math.random() * 0.9); b.m.visible = true; } }
  event(e) {
    const p = e.id && this.people.get(e.id), by = e.by && this.people.get(e.by); const DUST = ['#fff6e8', '#e8d8c8', '#ffffff'];
    if (e.e === 'gulp' && p) p.gulp = 1; if (e.e === 'shove' && p) p.jab = 1; if (e.e === 'miss' && p) p.jab = 0.6;
    if ((e.e === 'hit' || e.e === 'splat') && p) { p.squash = 1; this.puff(p.x, 0.7, p.z, 7, ['#ffd53a', '#ffffff'], { out: 3.4, up: 2 }); this.shake = Math.max(this.shake, 0.35); }
    if (e.e === 'fling' && p) { p.fly = 1; this.shake = 0.5; } if (e.e === 'grab' && p) { p.squash = 0.7; this.puff(p.x, 0.5, p.z, 6, DUST); }
    if (e.e === 'free' && by) this.puff(by.x, 0.9, by.z, 10, DUST, { out: 3 }); if (e.e === 'shaken' && p) { this.puff(p.x, 0.9, p.z, e.n ? 16 : 6, e.key ? ['#ffc42e', '#fff3b0'] : ['#b9f26b', '#ffffff'], { up: 4 }); this.shake = 0.4; }
    if (e.e === 'open') { const o = PROPS[e.i]; this.puff(o.x, 1, o.z, 16, ['#ffffff', '#ff6b98', '#5cc8ff', '#ffc42e', '#8edb45'], { up: 5, out: 2.6 }); } if (e.e === 'burp' && p) this.puff(p.x, 1, p.z, 5, ['#b9f26b'], { up: 1.5, out: 0.8, size: 1.3 }); if ((e.e === 'spit' || e.e === 'fake') && p) this.puff(p.x + Math.sin(p.dir) * 0.5, 0.8, p.z + Math.cos(p.dir) * 0.5, 7, ['#9fe0ff'], { up: 1.6, out: 1.6, size: 0.6 });
    if (e.e === 'door') this.shake = 1; if (e.e === 'unlock') { const d = DOORS[this.door?.spot ?? 0]; for (let i = 0; i < 3; i++) this.puff(d.x, 1.6, d.z, 24, ['#ffc42e', '#ff6b98', '#5cc8ff', '#8edb45', '#fff'], { up: 7, out: 5, life: 1.6 }); this.shake = 0.8; } if (e.e === 'dive' && p) this.puff(p.x, 0.6, p.z, 10, DUST);
  }

  screen(x, y, z) { const v = V(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, on: v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 }; }
  resize() { const w = this.host.clientWidth, h = this.host.clientHeight; if (w === this.w && h === this.h && !this.stale) return; this.stale = false; this.w = w; this.h = h; this.gl.setPixelRatio(Math.min(devicePixelRatio || 1, quality)); this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  draw(dt, view) {
    this.t += dt; const t = this.t; this.lag = (this.lag ?? 0.016) * 0.96 + dt * 0.04; if (t > 3 && this.lag > 0.03 && quality > 0.7 && t - (this.eased || 0) > 3) { this.eased = t; quality = Math.max(0.7, quality * 0.8); this.stale = true; }
    this.resize(); this.k.ticks.forEach((f) => f(t)); const near = (k) => Math.min(1, dt * k); this.belly.intensity = 0; this.busy.clear();
    for (const p of this.people.values()) if (p.st === 'search') { let best = 0, far = 9; PROPS.forEach((o, i) => { const d = Math.hypot(Math.max(Math.abs(p.x - o.x) - o.w / 2, 0), Math.max(Math.abs(p.z - o.z) - o.d / 2, 0)); if (d < far && !this.props[i].was) { far = d; best = i; } }); this.busy.add(best); }
    this.props.forEach((o, i) => { const r = o.rig; if (this.busy.has(i)) { r.rotation.z = Math.sin(t * 34) * 0.035; r.rotation.x = Math.cos(t * 29) * 0.025; r.scale.y = 1 + Math.sin(t * 26) * 0.03; } else { o.pop = Math.max(0, (o.pop || 0) - dt * 2); r.position.y = Math.sin(o.pop * Math.PI) * 0.45; r.rotation.z = lerp(r.rotation.z, o.was ? o.lean : 0, near(9)); r.rotation.x = lerp(r.rotation.x, 0, near(9)); r.scale.y = 1 + (o.pop > 0.7 ? 0.12 : 0); } });
    for (const p of this.people.values()) this.pose(p, dt, t);
    for (const it of this.items.values()) { const g = it.g; g.position.x = lerp(g.position.x, it.x, near(20)); g.position.z = lerp(g.position.z, it.z, near(20)); const key = it.kind === 'key'; g.position.y = lerp(g.position.y, it.y + (key ? 0.45 + Math.sin(t * 4) * 0.08 : 0), near(20)); g.rotation.y += dt * (key ? 3 : it.y > 0.1 ? 9 : 0); g.rotation.x = it.y > 0.1 ? g.rotation.x + dt * 8 : lerp(g.rotation.x, 0, near(10)); if (key) { this.belly.position.set(it.x, 0.9, it.z); this.belly.intensity = 14 + Math.sin(t * 8) * 4; } }
    for (const b of this.bits) if (b.life > 0) { b.life -= dt; b.v.y -= 11 * dt; b.m.position.addScaledVector(b.v, dt); if (b.m.position.y < 0.05) { b.m.position.y = 0.05; b.v.y *= -0.35; b.v.x *= 0.7; b.v.z *= 0.7; } b.m.scale.setScalar(Math.max(0.001, b.size * Math.min(1, (b.life / b.max) * 2))); if (b.life <= 0) b.m.visible = false; }
    const d = this.door; if (d) { d.pop = Math.min(1, d.pop + dt * 1.5); const e = 1 - (1 - d.pop) ** 3; d.g.scale.set(1, Math.max(0.01, e * (1 + Math.sin(d.pop * 9) * 0.12 * (1 - d.pop))), 1); d.open = lerp(d.open, d.want ? 1 : 0, near(7)); d.leaf.rotation.y = -d.open * 1.9; d.light.visible = d.open > 0.02; const rattling = d.prog > (d.old || 0); d.old = d.prog; d.rat = rattling ? 0.3 : Math.max(0, (d.rat || 0) - dt); d.lock.rotation.z = d.rat ? Math.sin(t * 40) * 0.13 : 0; d.lock.scale.setScalar(d.rat ? 1.08 : 1); d.lock.visible = d.open < 0.1; if (d.want) { const q = DOORS[d.spot]; this.belly.position.set(q.x * 0.9, 1.6, q.z * 0.9); this.belly.intensity = 40; } }
    // one camera angle for everybody: high, looking north, following you
    const f = view.focus || { x: 0, z: 0.4 }; const wide = Math.min(1, this.cam.aspect / 1.55); const fx = T.MathUtils.clamp(f.x, -3.4, 3.4) * (view.calm ? 0.5 : 1), fz = T.MathUtils.clamp(f.z, -2.5, 2.1); this.focus.lerp(V(fx, 0, fz), near(5)); this.shake = Math.max(0, this.shake - dt * 2.2); const s = view.still ? 0 : this.shake * this.shake * 0.35; const far = (view.far || 1) / Math.max(0.55, wide);
    this.cam.position.set(this.focus.x + Math.sin(t * 61) * s, 9.8 * far + Math.sin(t * 53) * s, this.focus.z + 9.2 * far); this.cam.lookAt(this.focus.x, 0.35, this.focus.z - 0.75); this.gl.render(this.scene, this.cam);
  }
  pose(p, dt, t) {
    const near = (k) => Math.min(1, dt * k); const { c, pivot, hands } = p; const root = c.root, body = c.body; const st = p.st; root.visible = st !== 'out' && st !== 'watch'; if (!root.visible) return;
    const holder = st === 'held' && this.people.get(p.other); const rage = holder ? Math.sin(t * 30) : 0;
    if (p.fresh) { root.position.set(p.x, 0, p.z); root.rotation.y = p.dir; p.fresh = false; }
    if (holder) { const dir = holder.c.root.rotation.y; root.position.x = holder.c.root.position.x + Math.sin(dir) * 0.72; root.position.z = holder.c.root.position.z + Math.cos(dir) * 0.72; root.rotation.y = dir + Math.PI; } else { root.position.x = p.x; root.position.z = p.z; root.rotation.y = turn(root.rotation.y, p.dir, near(st === 'stun' ? 3 : 16)); }
    p.lift = lerp(p.lift, holder ? 1.05 + rage * 0.17 : 0, near(holder ? 26 : 10)); p.flip = lerp(p.flip, holder ? Math.PI : st === 'stun' ? -1.35 : 0, near(st === 'stun' ? 12 : 14)); p.fly = Math.max(0, p.fly - dt * 1.7);
    const go = Math.hypot(p.vx, p.vz), moving = go > 0.5 && (st === 'free' || st === 'hold'); p.walk += dt * go * 3.4; const sw = Math.sin(p.walk);
    p.squash = Math.max(0, p.squash - dt * 4); p.gulp = Math.max(0, p.gulp - dt * 1.6); p.jab = Math.max(0, p.jab - dt * 4.5);
    const cough = st === 'cough' ? Math.max(0, Math.sin(t * 11)) ** 3 : 0; if (cough > 0.95 && Math.random() < 0.3) this.puff(p.x + Math.sin(p.dir) * 0.6, 0.75, p.z + Math.cos(p.dir) * 0.6, 1, ['#b9f26b', '#e8ffd0'], { up: 1, out: 1, size: 0.7, life: 0.5 });
    root.position.y = p.lift + Math.sin(p.fly * Math.PI) * 1.3; pivot.rotation.x = p.flip + (p.fly ? t * 14 : 0) + (moving ? go * 0.03 : 0) + (st === 'search' ? 0.42 + Math.sin(t * 20) * 0.08 : 0) + cough * 0.55 + (p.jab > 0.5 ? 0.35 : 0); pivot.rotation.z = (moving ? sw * 0.13 : 0) + (holder ? Math.sin(t * 23) * 0.22 : 0) + (st === 'hold' ? Math.sin(t * 30) * 0.05 : 0); pivot.position.y = 0.55 + (moving ? Math.abs(sw) * 0.09 : 0) - (st === 'stun' ? 0.16 : 0);
    const g = Math.sin(p.gulp * Math.PI), idle = Math.sin(t * 2.4 + p.x) * 0.02; body.scale.set(1 + g * 0.28 - idle + p.squash * 0.25 + cough * 0.12, 1 - g * 0.12 + idle - p.squash * 0.28 - cough * 0.1 + (st === 'gulp' ? 0.18 : 0), 1 + g * 0.28 - idle + p.squash * 0.25);
    c.feet.forEach((f, i) => { const s = Math.sin(p.walk + i * Math.PI); f.position.y = 0.07 + (moving ? Math.max(0, s) * 0.16 : holder || p.fly ? Math.sin(t * 26 + i * 3) * 0.08 : 0); f.position.z = p.feetZ[i] + (moving ? Math.cos(p.walk + i * Math.PI) * 0.15 : 0); });
    for (const h of hands) { const s = h.userData.s; let x = s * 0.56, y = 0.42 + idle * 2, z = 0.12; if (moving) { z += Math.sin(p.walk + (s > 0 ? 0 : Math.PI)) * 0.24; y += 0.06; } if (st === 'search') { x = s * 0.24; y = 0.55 + Math.sin(t * 24 + s * 1.6) * 0.16; z = 0.62; } if (st === 'hold') { x = s * 0.2; y = 1.0 + Math.sin(t * 30) * 0.17; z = 0.62; } if (holder) { x = s * 0.5; y = 1.12 + Math.sin(t * 19 + s) * 0.14; z = 0.05; } if (st === 'cough') { x = s * 0.2; y = 0.5; z = 0.5; } if (st === 'gulp') { x = s * 0.16; y = 0.7; z = 0.45; } if (st === 'stun') { x = s * 0.7; y = 0.7; } if (p.jab > 0) { x = lerp(x, s * 0.2, p.jab); z += p.jab * 0.75; y = lerp(y, 0.55, p.jab); } h.position.x = lerp(h.position.x, x, near(22)); h.position.y = lerp(h.position.y, y, near(22)); h.position.z = lerp(h.position.z, z, near(22)); }
    p.stars.visible = st === 'stun'; p.stars.rotation.y = t * 6; if (p.safe && st === 'free') root.visible = Math.sin(t * 22) > -0.72; // just got away: flickers while nobody can grab them
    c.blink -= dt; if (c.blink < -0.13) c.blink = 1.8 + Math.random() * 4; const wide = holder || p.fly ? 1.25 : st === 'stun' ? 0.35 : c.blink < 0 ? 0.1 : 1; for (const e of c.eyes) { e.g.scale.y = lerp(e.g.scale.y, wide, near(26)); e.ball.rotation.y = holder ? Math.sin(t * 15) * 0.6 : 0; e.ball.rotation.x = holder ? Math.cos(t * 15) * 0.6 : 0; }
    if (p.glow) { this.belly.position.set(p.x, 0.7, p.z); this.belly.intensity = 26 + Math.sin(t * 9) * 12; if (Math.random() < 0.25) this.puff(p.x, 0.9, p.z, 1, ['#ffd53a'], { up: 2, out: 0.8, size: 0.6 }); }
  }
}
