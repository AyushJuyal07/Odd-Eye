// Building blocks for the 3D rooms: rounded furniture, painted textures, walls with real openings.
import * as T from '../../vendor/three.js';

export const INK = '#2a1458', BONE = '#fff6e8', RED = '#f2414f', SUN = '#ffbe26', TEAL = '#12a8a6', BLUE = '#3558d8', WINE = '#b8306c', MOSS = '#2f9e5f', WOOD = '#9a5a32', DARK = '#5b3222';

const mats = new Map(), geos = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o, (k, v) => (v?.isTexture ? v.uuid : v));
  if (!mats.has(key)) mats.set(key, new T.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, envMapIntensity: 0.55, ...o }));
  return mats.get(key);
}
export const glow = (color, k = 1.6) => mat(color, { emissive: color, emissiveIntensity: k });
export const metal = (color = '#c9ccd8') => mat(color, { metalness: 0.85, roughness: 0.28, envMapIntensity: 1 });
const geo = (key, make) => { if (!geos.has(key)) geos.set(key, make()); return geos.get(key); };

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const texes = new Map();
export const cached = (key, make) => { if (!texes.has(key)) texes.set(key, make()); return texes.get(key); };
const rand = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const shade = (c, k) => '#' + new T.Color(c).multiplyScalar(k).getHexString();

export const planks = (a, size = 0.25) => cached('planks' + a + size, () => canvasTex(1024, 1024, (g, w, h) => {
  const r = rand(77); const n = 8, bw = w / n;
  for (let i = 0; i < n; i++) { let y = -r() * 500; while (y < h) { const len = 380 + r() * 300; g.fillStyle = shade(a, 0.78 + r() * 0.34); g.fillRect(i * bw, y, bw, len); g.strokeStyle = shade(a, 0.62); g.globalAlpha = 0.3; g.lineWidth = 1.5; for (let k = 0; k < 9; k++) { const x = i * bw + r() * bw; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + r() * 14 - 7, y + len / 3, x + r() * 14 - 7, y + len / 1.5, x, y + len); g.stroke(); } g.globalAlpha = 1; g.fillStyle = shade(a, 0.4); g.fillRect(i * bw, y + len - 3, bw, 3); y += len; } g.fillRect(i * bw, 0, 3, h); }
}, [size, size]));
export const grain = (a) => cached('grain' + a, () => canvasTex(512, 512, (g, w, h) => { const r = rand(9); g.fillStyle = a; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.strokeStyle = shade(a, 0.7 + r() * 0.5); g.globalAlpha = 0.35; g.lineWidth = 1 + r() * 2; const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 26 - 13, w * 0.6, y + r() * 26 - 13, w, y); g.stroke(); } }, [1, 1]));
export const wood = (a = WOOD) => mat('#ffffff', { map: grain(a), roughness: 0.5 });
export const checks = (a, b, size = 0.5) => cached('checks' + a + b, () => canvasTex(512, 512, (g) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * 256, j * 256, 256, 256); g.strokeStyle = '#0002'; g.lineWidth = 5; g.strokeRect(i * 256, j * 256, 256, 256); } }, [size, size]));
export const paper = (kind, a, b) => cached('paper' + kind + a + b, () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b;
  if (kind === 'stripe') for (let i = 0; i < 4; i++) g.fillRect(i * 128, 0, 56, h);
  if (kind === 'tile') { g.strokeStyle = b; g.lineWidth = 9; for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) g.strokeRect(i * 256 + (j % 2) * 128, j * 128, 256, 128); }
  if (kind === 'star') for (const [x, y, s] of [[90, 100, 22], [330, 60, 14], [420, 260, 24], [200, 330, 15], [70, 440, 18], [360, 460, 13]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? s * 0.45 : s, t = (i * Math.PI) / 5 - 1.57; g.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } g.fill(); }
  if (kind === 'deco') for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 3; k > 0; k--) { g.beginPath(); g.arc(128 + i * 256, 256 + j * 256, k * 40, Math.PI, 0); g.lineWidth = 12; g.strokeStyle = b; g.stroke(); }
}, [0.5, 0.5]));
export const print = (key, w, h, draw) => cached('print' + key, () => canvasTex(w, h, draw));
export const type = (g, s, x, y, size, fill, max) => { g.fillStyle = fill; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${size}px "Titan One", Impact, sans-serif`; g.fillText(s, x, y, max); };

export class Kit {
  constructor(view, dims) { this.v = view; this.w = dims[0]; this.d = dims[1]; this.h = dims[2]; this.root = new T.Group(); this.cur = this.root; this.objs = {}; this.solids = []; this.ticks = []; this.lights = []; }
  add(m, o = {}) {
    m.position.set(o.x || 0, o.y || 0, o.z || 0); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); if (o.s) m.scale.set(...(Array.isArray(o.s) ? o.s : [o.s, o.s, o.s]));
    if (m.isMesh) { m.castShadow = o.cast !== false; m.receiveShadow = true; } this.cur.add(m); return m;
  }
  mesh(g, c, o) { return this.add(new T.Mesh(g, c?.isMaterial ? c : mat(c)), o); }
  // y is the underside, unless o.mid is set
  box(w, h, d, c, o = {}) { const r = Math.min(o.r ?? 0.05, w / 2.1, h / 2.1, d / 2.1); return this.mesh(geo(`b${w},${h},${d},${r}`, () => new T.RoundedBoxGeometry(w, h, d, 2, r)), c, { ...o, y: (o.y || 0) + (o.mid ? 0 : h / 2) }); }
  cyl(a, b, h, c, o = {}) { return this.mesh(geo(`c${a},${b},${h}`, () => new T.CylinderGeometry(a, b, h, 28)), c, { ...o, y: (o.y || 0) + (o.mid ? 0 : h / 2) }); }
  ball(r, c, o = {}) { return this.mesh(geo(`s${r}`, () => r < 0.09 ? new T.SphereGeometry(r, 12, 9) : new T.SphereGeometry(r, 24, 16)), c, o); }
  cone(r, h, c, o = {}) { return this.mesh(geo(`k${r},${h}`, () => new T.ConeGeometry(r, h, 24)), c, { ...o, y: (o.y || 0) + (o.mid ? 0 : h / 2) }); }
  ring(r, t, c, o = {}) { return this.mesh(geo(`t${r},${t},${o.arc || 0}`, () => new T.TorusGeometry(r, t, 14, 40, o.arc || Math.PI * 2)), c, o); }
  lathe(pts, c, o = {}) { return this.mesh(geo('l' + pts, () => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), 36)), c?.isMaterial ? c : mat(c, { side: T.DoubleSide }), o); }
  tube(pts, r, c, o = {}) { return this.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 28, r, 10), c, o); }
  flat(w, h, tex, o = {}) { return this.mesh(geo(`p${w},${h}`, () => new T.PlaneGeometry(w, h)), tex.isTexture ? mat('#ffffff', { map: tex, roughness: 0.8, ...(o.lit ? { emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: o.lit } : {}) }) : tex, { cast: false, ...o }); }
  shape(pts, depth, c, o = {}) { const s = new T.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return this.mesh(new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), c, o); }
  group(o, fn) { const g = new T.Group(); this.add(g, o); const was = this.cur; this.cur = g; fn(g); this.cur = was; return g; }
  // Stand something on a wall: u runs left to right as you face it, and local +z points into the room.
  on(wall, u, y, fn) { const [w, d] = [this.w / 2, this.d / 2]; return this.group({ n: { x: u, y, z: -d }, e: { x: w, y, z: u, ry: -Math.PI / 2 }, s: { x: -u, y, z: d, ry: Math.PI }, w: { x: -w, y, z: -u, ry: Math.PI / 2 } }[wall], fn); }
  // A detail players can check. f is the middle of it, r how big it is.
  obj(key, f, r, fn) { const g = this.group({}, fn); g.userData.key = key; const hit = new T.Mesh(geo('hit' + r, () => new T.SphereGeometry(r, 8, 6)), mat('#fff')); hit.visible = false; hit.position.set(...f); g.add(hit); this.objs[key] = { group: g, hit, r }; return g; }
  solid(x, z, w, d) { this.solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]); }
  lamp(color, power, dist, o) { const l = new T.PointLight(color, power, dist, 1.6); l.position.set(o.x || 0, o.y || 0, o.z || 0); this.cur.add(l); return l; }
  wall(side, material, holes = []) {
    const len = side === 'n' || side === 's' ? this.w : this.d;
    this.on(side, 0, 0, () => {
      const s = new T.Shape(); s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, this.h); s.lineTo(-len / 2, this.h);
      for (const o of holes) { const p = new T.Path(); if (o.r) p.absarc(o.u, o.y, o.r, 0, Math.PI * 2, true); else { p.moveTo(o.u - o.w / 2, o.y); p.lineTo(o.u - o.w / 2, o.y + o.h); p.lineTo(o.u + o.w / 2, o.y + o.h); p.lineTo(o.u + o.w / 2, o.y); } s.holes.push(p); }
      this.mesh(new T.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false, curveSegments: 40 }), material, { z: -0.3 });
    });
  }
  shell(wallMat, floorMat, { holes = {}, skirt = BONE, dado, ceiling = '#fff4e4' } = {}) {
    const f = this.flat(this.w, this.d, floorMat, { rx: -Math.PI / 2 }); f.geometry = new T.PlaneGeometry(this.w, this.d); const uv = f.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * this.w, uv.getY(i) * this.d); f.userData.floor = true;
    this.flat(this.w, this.d, mat(ceiling, { roughness: 1 }), { rx: Math.PI / 2, y: this.h });
    for (const s of ['n', 'e', 's', 'w']) {
      this.wall(s, wallMat, holes[s]); const len = s === 'n' || s === 's' ? this.w : this.d; const doors = (holes[s] || []).filter((o) => o.y < 0.3 && !o.r);
      const runs = []; let at = -len / 2; for (const o of doors.sort((a, b) => a.u - b.u)) { runs.push([at, o.u - o.w / 2]); at = o.u + o.w / 2; } runs.push([at, len / 2]);
      this.on(s, 0, 0, () => { for (const [a, b] of runs) { this.box(b - a, 0.28, 0.1, skirt, { x: (a + b) / 2, z: 0.05 }); if (dado) { this.box(b - a, 1.25, 0.06, dado, { x: (a + b) / 2, z: 0.02, y: 0.2 }); this.box(b - a, 0.09, 0.13, skirt, { x: (a + b) / 2, z: 0.05, y: 1.42 }); } } this.box(len, 0.16, 0.16, skirt, { z: 0.08, y: this.h - 0.16 }); });
    }
  }
  // Frame and sky behind an opening in the wall. Draw what is outside in fn; it sits behind the glass.
  window(side, u, y, w, h, sky, frame, fn, { bars = true } = {}) {
    this.on(side, u, y, () => {
      const t = 0.14; this.box(w + t * 2, t, 0.3, frame, { y: h / 2, z: 0.02 }); this.box(w + t * 2 + 0.2, t, 0.42, frame, { y: -h / 2 - t, z: 0.08 }); for (const k of [-1, 1]) this.box(t, h, 0.3, frame, { x: k * (w / 2 + t / 2), y: -h / 2, z: 0.02 });
      if (bars) { this.box(0.07, h, 0.08, frame, { y: -h / 2, z: -0.1 }); this.box(w, 0.07, 0.08, frame, { y: -0.03, z: -0.1 }); }
      this.flat(w * 2.6, h * 2.4, sky, { z: -2.2 }); fn?.();
    });
  }
}
export const sky = (top, low, stars) => cached('sky' + top + low + stars, () => new T.MeshBasicMaterial({ map: canvasTex(256, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, top); l.addColorStop(1, low); g.fillStyle = l; g.fillRect(0, 0, w, h); if (stars) { const r = rand(5); g.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { g.globalAlpha = 0.3 + r() * 0.7; g.fillRect(r() * w, r() * h * 0.8, 1.6, 1.6); } } }), toneMapped: false }));
export { T };
