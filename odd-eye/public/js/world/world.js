// The 3D stage: builds a room, moves everyone about in it, and turns 3D spots into screen spots for the labels.
import { T, Kit } from './kit.js';
import { critter } from './critters.js';
import { BUILD, DIMS, MOOD } from './rooms3d.js';
export { DIMS };

const TOUCH = matchMedia('(hover: none)').matches; let quality = TOUCH ? 1.5 : 1.75;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
let gl, envTex; // one renderer for the whole game, moved from screen to screen
function renderer() {
  if (!gl) { gl = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.0; const p = new T.PMREMGenerator(gl); envTex = p.fromScene(new T.RoomEnvironment(), 0.04).texture; p.dispose(); }
  return gl;
}
export const supported = () => { try { renderer(); return true; } catch { return false; } };

function furnish(scene, id, view) {
  const k = new Kit(view, DIMS[id]); BUILD[id](k, view); scene.add(k.root); k.root.updateMatrixWorld(true);
  const m = MOOD[id]; scene.background = new T.Color(m.fog);
  const hemi = new T.HemisphereLight(m.hemi[0], m.hemi[1], m.hemi[2] * 1.05); k.root.add(hemi);
  const sun = new T.SpotLight(m.sun[0], m.sun[1] * 27, 24, 1.2, 0.9, 1.5); sun.position.set(1.6, k.h - 0.15, 1.4); sun.target.position.set(0, 0, 0); sun.castShadow = true; sun.shadow.mapSize.setScalar(TOUCH ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5; sun.shadow.camera.near = 0.3; k.root.add(sun, sun.target);
  for (const key in k.objs) k.objs[key].at = k.objs[key].hit.getWorldPosition(V());
  scene.environment = envTex; scene.environmentIntensity = 0.42;
  return k;
}
function discard(k) { k.root.removeFromParent(); k.root.traverse((o) => { if (o.shadow?.map) o.shadow.map.dispose(); }); }

// Pictures of a room: close-ups of some details, or the whole room for the key '*'. Used by the reveal, the bonus guess and the menus.
export function album(id, view, keys, w = 480, h = 320) {
  const r = renderer(), scene = new T.Scene(), k = furnish(scene, id, view), out = {}; const [hw, hd] = [k.w / 2, k.d / 2]; k.ticks.forEach((f) => f(0.6));
  const cam = new T.PerspectiveCamera(38, w / h, 0.05, 40), pr = r.getPixelRatio(), size = r.getSize(new T.Vector2()); r.setPixelRatio(1); r.setSize(w, h, false);
  for (const key of keys) {
    if (key === '*') { cam.fov = 66; cam.position.set(1.3, 2.9, hd - 1.3); cam.lookAt(-0.1, 1.35, -hd); } else {
      const o = k.objs[key]; const dist = Math.max(1.5, o.r * 2.6); const dir = V(-o.at.x / hw, 0, -o.at.z / hd); if (dir.length() < 0.42) dir.set(0.15, 0, 1); else if (Math.abs(dir.x) > Math.abs(dir.z)) dir.set(Math.sign(dir.x), 0, dir.z * 0.3); else dir.set(dir.x * 0.3, 0, Math.sign(dir.z)); dir.normalize(); cam.fov = 38;
      cam.position.copy(o.at).addScaledVector(dir, dist); cam.position.y = Math.min(k.h - 0.3, o.at.y + (o.at.y < 1.9 ? dist * 0.42 : 0.05)); cam.position.x = T.MathUtils.clamp(cam.position.x, -hw + 0.3, hw - 0.3); cam.position.z = T.MathUtils.clamp(cam.position.z, -hd + 0.3, hd - 0.3); cam.lookAt(o.at);
    }
    cam.updateProjectionMatrix(); r.render(scene, cam); out[key] = r.domElement.toDataURL('image/jpeg', 0.86);
  }
  r.setPixelRatio(pr); r.setSize(size.x, size.y, false); discard(k); return out;
}

export class World {
  constructor(host, id, on) {
    this.host = host; this.id = id; this.on = on; this.gl = renderer(); this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(56, 1.5, 0.05, 60); this.people = new Map(); this.held = new Set();
    this.dims = DIMS[id]; this.yaw = 0; this.pitch = 0.34; this.dist = 4.3; this.near = null; this.goal = null; this.t = 0; this.camAt = V(0, 2, 4);
    const c = this.canvas = this.gl.domElement; host.append(c); this.ray = new T.Raycaster(); this.bind(c);
    this.dark = new T.Group(); this.dark.add(new T.AmbientLight('#ffffff', 2.4)); this.scene.add(this.dark);
  }
  bind(c) {
    let from = null, moved = 0; this.off = [];
    const listen = (t, e, f, o) => { t.addEventListener(e, f, o); this.off.push(() => t.removeEventListener(e, f, o)); };
    listen(c, 'pointerdown', (e) => { from = [e.clientX, e.clientY, this.yaw, this.pitch]; moved = 0; c.setPointerCapture(e.pointerId); });
    listen(c, 'pointermove', (e) => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; moved = Math.max(moved, Math.hypot(dx, dy)); if (moved > 7) { this.yaw = from[2] - dx * 0.0062; this.pitch = T.MathUtils.clamp(from[3] + dy * 0.004, -0.25, 0.95); } });
    listen(c, 'pointerup', (e) => { if (from && moved <= 7) this.tap(e); from = null; }); listen(c, 'pointercancel', () => { from = null; });
    listen(c, 'wheel', (e) => { e.preventDefault(); this.dist = T.MathUtils.clamp(this.dist + e.deltaY * 0.004, 2, 5.5); }, { passive: false });
  }
  tap(e) {
    const b = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.cam);
    const hitting = (list, deep) => this.ray.intersectObjects(list, deep)[0];
    const person = hitting([...this.people.values()].map((p) => p.c.root), true); const up = (o, f) => { while (o && !f(o)) o = o.parent; return o; };
    if (person) { const id = up(person.object, (o) => o.userData.pid)?.userData.pid; if (id) return this.on.person(id); }
    if (!this.kit) return; const solid = hitting([this.kit.root], true); let key = solid && up(solid.object, (o) => o.userData.key)?.userData.key;
    const halo = hitting(Object.values(this.kit.objs).map((o) => o.hit), false); if (!key && halo && (!solid || solid.object.userData.floor || halo.distance < solid.distance)) key = Object.keys(this.kit.objs).find((q) => this.kit.objs[q].hit === halo.object);
    if (key && !(key === 'rug')) { const o = this.kit.objs[key]; const d = V(-o.at.x, 0, -o.at.z); d.setLength(Math.min(1.5, d.length())); this.goal = this.free(o.at.x + d.x, o.at.z + d.z); this.face = key; return this.on.pick(key); }
    if (solid) this.goal = this.free(solid.point.x, solid.point.z);
  }
  // ---- room ----
  set(view) {
    if (this.kit) { discard(this.kit); this.kit = null; } this.near = null; this.view = view; this.dark.visible = !view;
    if (view) { this.kit = furnish(this.scene, this.id, view); } else { this.scene.background = new T.Color('#0b0624'); this.scene.environment = null; }
    for (const p of this.people.values()) this.lights(p);
  }
  lights(p) { p.c.root.traverse((o) => { if (o.isMesh && !o.userData.eye) o.visible = !!this.view; }); }
  // ---- people. Places are sent as 0..1200 by 0..800, whatever the size of the room ----
  toWorld(x, y) { return [(x / 1200 - 0.5) * 12, (y / 800 - 0.5) * 10]; }
  add(id, look, i, n, me) {
    const c = critter(look); c.root.userData.pid = id; c.eyes.forEach((e) => e.g.traverse((o) => { o.userData.eye = true; }));
    const x = (i - (n - 1) / 2) * Math.min(1.45, 9.6 / n), z = { study: 0.3, kitchen: 2.9, nursery: -0.6, motel: 1.0, train: 0.9 }[this.id] + (i % 2) * 0.7; c.root.position.set(x, 0, z); c.root.rotation.y = Math.PI; this.scene.add(c.root);
    const p = { id, c, v: V(), to: V(x, 0, z), turn: Math.PI, hop: 0, walk: 0, me }; this.people.set(id, p); if (me) { this.me = p; this.camAt.set(x, 2, z + 3); } this.lights(p); return p;
  }
  remove(id) { this.people.get(id)?.c.root.removeFromParent(); this.people.delete(id); }
  peer(id, x, y) { const p = this.people.get(id); if (p) { const [a, b] = this.toWorld(x, y); p.to.set(a, 0, b); } }
  hop(id) { const p = this.people.get(id); if (p && !p.hop) p.hop = 0.001; }
  free(x, z, r = 0.36) {
    const [w, d] = [this.dims[0] / 2 - 0.55, this.dims[1] / 2 - 0.55]; const out = V(T.MathUtils.clamp(x, -w, w), 0, T.MathUtils.clamp(z, -d, d));
    for (let pass = 0; pass < 2; pass++) for (const [a, b, c, e] of this.kit?.solids || []) { const l = a - r, q = b + r, t = c - r, u = e + r; if (out.x > l && out.x < q && out.z > t && out.z < u) { const m = [[out.x - l, 'x', l], [q - out.x, 'x', q], [out.z - t, 'z', t], [u - out.z, 'z', u]].filter(([, ax, v]) => Math.abs(v) <= (ax === 'x' ? w : d) + 0.01).sort((f, g) => f[0] - g[0])[0]; if (m) out[m[1]] = m[2]; } }
    return out;
  }
  screen(v) { const p = v.clone().project(this.cam); return { x: (p.x + 1) / 2, y: (1 - p.y) / 2, on: p.z < 1 && Math.abs(p.x) < 1.15 && Math.abs(p.y) < 1.2 }; }
  resize() { const w = this.host.clientWidth, h = this.host.clientHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.gl.setPixelRatio(Math.min(devicePixelRatio || 1, quality)); this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h * 1.2 ? 68 : 56; this.cam.updateProjectionMatrix(); }

  step(dt, info) {
    // struggling device: draw fewer pixels, then drop the shadows
    this.lag = (this.lag ?? 0.016) * 0.96 + dt * 0.04; if (this.t > 2 && this.lag > 0.034 && !this.eased) { this.eased = this.t; quality = Math.max(0.8, quality * 0.7); this.w = 0; if (quality <= 0.8) this.gl.shadowMap.autoUpdate = false; } if (this.eased && this.t - this.eased > 3) this.eased = 0;
    this.t += dt; const t = this.t; this.resize(); this.kit?.ticks.forEach((f) => f(t)); const me = this.me; const lerp = T.MathUtils.lerp;
    for (const p of this.people.values()) {
      const at = p.c.root.position; if (!p.set && this.kit) { at.copy(this.free(at.x, at.z)); p.to.copy(at); p.set = true; } const want = V(); let speed = 3.3;
      if (p.me) {
        let fx = 0, fz = 0; for (const [a, b] of this.held) { fx += a; fz += b; }
        if (fx || fz) { this.goal = null; this.face = null; const l = Math.hypot(fx, fz); fx /= l; fz /= l; want.set(Math.cos(this.yaw) * fx + Math.sin(this.yaw) * fz, 0, -Math.sin(this.yaw) * fx + Math.cos(this.yaw) * fz); this.yaw -= fx * dt * 1.5; }
        else if (this.goal) { want.subVectors(this.goal, at); if (want.length() < 0.12) { want.set(0, 0, 0); this.goal = null; } else want.normalize(); }
      } else { if (info.wander?.(p.id, t)) { const q = info.wander(p.id, t); const f = this.free(q[0], q[1]); p.to.copy(f); speed = 1.7; } want.subVectors(p.to, at); const l = want.length(); if (l < 0.06) want.set(0, 0, 0); else { want.normalize(); if (!info.bot?.(p.id)) speed = Math.max(3.3, l * 5); } }
      p.v.lerp(want.multiplyScalar(speed), Math.min(1, dt * 11)); const next = this.free(at.x + p.v.x * dt, at.z + p.v.z * dt); const stuck = p.me && this.goal && next.distanceTo(at) < 0.003 * dt * 60; at.copy(next); if (stuck) { p.stuck = (p.stuck || 0) + dt; if (p.stuck > 0.4) { this.goal = null; p.stuck = 0; } }
      const go = p.v.length(); const moving = go > 0.45; if (moving) p.turn = Math.atan2(p.v.x, p.v.z);
      const gaze = info.gaze(p.id); const g = gaze && this.people.get(gaze)?.c.root.position; const looking = p.me && !gaze && this.near && this.kit ? this.kit.objs[this.near].at : null;
      if (!moving && g) p.turn = Math.atan2(g.x - at.x, g.z - at.z); else if (!moving && looking && (this.face || true)) p.turn = Math.atan2(looking.x - at.x, looking.z - at.z);
      let d = p.turn - p.c.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); p.c.root.rotation.y += d * Math.min(1, dt * 10);
      // squash, waddle, hop, float
      p.walk += dt * go * 4.2; const b = p.c.body; const swing = Math.sin(p.walk); const talk = info.speaker === p.id; const idle = Math.sin(t * 2.2 + at.x * 3) * 0.018;
      if (p.hop) { p.hop += dt * 2.3; if (p.hop >= 1) p.hop = 0; } const arc = p.hop ? Math.sin(p.hop * Math.PI) : 0; const bounce = moving ? Math.abs(swing) * 0.07 : talk ? Math.abs(Math.sin(t * 7)) * 0.08 : 0;
      b.position.y = arc * 0.62 + bounce + (b.userData.float ? 0.1 + Math.sin(t * 2 + at.x) * 0.05 : 0); b.rotation.z = moving ? swing * 0.1 : talk ? Math.sin(t * 7) * 0.05 : 0; const sq = p.hop && (p.hop < 0.12 || p.hop > 0.88) ? 0.13 : 0; b.scale.set(1 - idle + sq, 1 + idle - sq + (p.hop && !sq ? 0.05 : 0), 1 - idle + sq);
      p.c.feet.forEach((f, i) => { const s = Math.sin(p.walk + i * Math.PI); f.position.y = 0.07 + (moving ? Math.max(0, s) * 0.13 : 0) + arc * 0.5; f.position.z = (f.userData.z ??= f.position.z) + (moving ? Math.cos(p.walk + i * Math.PI) * 0.12 : 0); });
      // eyes
      p.c.blink -= dt; if (p.c.blink < -0.13) p.c.blink = 1.8 + Math.random() * 4; const lid = p.c.blink < 0 ? 0.1 : 1; const tgt = g ? V(g.x, 0.7, g.z) : looking; let ex = 0, ey = 0; if (tgt) { const l = p.c.root.worldToLocal(tgt.clone()); ex = T.MathUtils.clamp(Math.atan2(l.x, Math.max(0.2, l.z)), -0.62, 0.62); ey = T.MathUtils.clamp(-Math.atan2(l.y - 0.6, Math.hypot(l.x, l.z)), -0.6, 0.6); }
      for (const e of p.c.eyes) { e.g.scale.set(e.big, lerp(e.g.scale.y, lid * e.big, Math.min(1, dt * 30)), e.big); e.ball.rotation.y = lerp(e.ball.rotation.y, ex, Math.min(1, dt * 12)); e.ball.rotation.x = lerp(e.ball.rotation.x, ey, Math.min(1, dt * 12)); }
      if (p.me) p.moving = moving;
      const seen = !!this.view || Math.sin(p.c.root.rotation.y) * (this.camAt.x - at.x) + Math.cos(p.c.root.rotation.y) * (this.camAt.z - at.z) > 0.2; for (const e of p.c.eyes) e.g.visible = seen; // in the dark, no eyes on the back of a head
    }
    if (me) {
      // what am I standing by? Close things win, things in front of me win ties.
      let best = null, far = 1e9; if (this.kit) { const a = me.c.root.position; const f = V(Math.sin(p2(me)), 0, Math.cos(p2(me))); for (const [key, o] of Object.entries(this.kit.objs)) { const d = V(o.at.x - a.x, 0, o.at.z - a.z); const l = d.length(); if (l > 2.1 + o.r * 0.7) continue; const s = l - o.r * 0.35 - (l > 0.01 ? d.normalize().dot(f) : 1) * 0.9 - (key === this.face ? 1.6 : 0) + (key === 'rug' ? 0.9 : 0); if (s < far) { far = s; best = key; } } }
      if (best !== this.near) { this.mark(this.near, false); this.near = best; this.mark(best, true); this.on.near(best); }
      // camera: behind and above, pulled in when a wall is in the way
      const a = me.c.root.position; const look = V(a.x, 1.15, a.z); const dir = V(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); let l = this.dist; const [hw, hd, h] = [this.dims[0] / 2 - 0.25, this.dims[1] / 2 - 0.25, this.dims[2] - 0.25];
      for (const [q, k, lim] of [[dir.x, look.x, hw], [dir.z, look.z, hd]]) if (q) l = Math.min(l, ((q > 0 ? lim : -lim) - k) / q); if (dir.y > 0) l = Math.min(l, (h - look.y) / dir.y); // something in the way? look from higher up before moving in close
      const roomFor = (q) => { let n = this.dist; for (const [c, k, lim] of [[q.x, look.x, hw], [q.z, look.z, hd]]) if (c) n = Math.min(n, ((c > 0 ? lim : -lim) - k) / c); return q.y > 0 ? Math.min(n, (h - look.y) / q.y) : n; };
      if (this.kit && (this.probe = (this.probe || 0) + 1) % 4 === 1) {
        let top = null; for (const lift of [0, 0.3, 0.62]) { const p = Math.min(1.15, this.pitch + lift); const q = V(Math.sin(this.yaw) * Math.cos(p), Math.sin(p), Math.cos(this.yaw) * Math.cos(p)); this.ray.set(look, q); const max = roomFor(q); this.ray.far = max + 0.2; const hit = this.ray.intersectObject(this.kit.root, true).find((m) => m.object.visible); const n = Math.min(max, hit ? hit.distance - 0.22 : 1e9); if (!top || n > top.n + 0.35) top = { lift, n, hit: !!hit }; if (n > 2.6) break; }
        this.ray.far = Infinity; this.best = top;
      }
      if (this.best?.lift) { const p = Math.min(1.15, this.pitch + this.best.lift); dir.set(Math.sin(this.yaw) * Math.cos(p), Math.sin(p), Math.cos(this.yaw) * Math.cos(p)); }
      l = Math.max(0.75, Math.min(roomFor(dir), this.best?.n ?? 1e9)); const want = look.clone().addScaledVector(dir, l); if (l < 2.2 && !this.best?.hit) want.y = Math.min(h, want.y + (2.2 - l) * 0.55); this.camAt.lerp(want, Math.min(1, dt * 9)); this.cam.position.copy(this.camAt); const ahead = look.clone().addScaledVector(dir, -0.7); ahead.y = look.y + 0.12 - Math.sin(this.pitch) * 0.5; this.cam.lookAt(ahead); me.c.root.visible = this.camAt.distanceTo(look) > 0.95;
      if (this.kit?.root.userData.shake) { this.cam.position.y += Math.sin(t * 17) * 0.004 + Math.sin(t * 5.3) * 0.006; }
    }
    this.gl.render(this.scene, this.cam);
  }
  mark(key, on) { const o = key && this.kit?.objs[key]; if (!o) return; o.group.traverse((m) => { if (!m.isMesh || m === o.hit || !m.material.emissive) return; if (on) { m.userData.was = m.material; const c = m.material.clone(); if (!c.emissiveIntensity || c.emissive.getHex() === 0) { c.emissive.set('#ffffff'); c.emissiveIntensity = 0.16; if (c.map) c.emissiveMap = c.map; } m.material = c; } else if (m.userData.was) { m.material.dispose(); m.material = m.userData.was; m.userData.was = null; } }); }
  // where I am, in the units everyone shares
  place() { const a = this.me.c.root.position; return [Math.round((a.x / 12 + 0.5) * 1200), Math.round((a.z / 10 + 0.5) * 800)]; }
  stop() { this.off.forEach((f) => f()); if (this.kit) discard(this.kit); for (const id of [...this.people.keys()]) this.remove(id); if (this.canvas.parentNode === this.host) this.canvas.remove(); }
}
const p2 = (p) => p.c.root.rotation.y;
