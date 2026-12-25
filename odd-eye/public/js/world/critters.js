// The eight characters in 3D. Each is about 1.15 units tall and faces +z.
import { T, Kit, mat, INK } from './kit.js';

const W = '#fffdfa', PINK = '#ff5d8f';
const soft = (c) => mat(c, { roughness: 0.55, envMapIntensity: 0.6 });
const shine = (c) => mat(c, { roughness: 0.12, envMapIntensity: 1 });
const COLORS = { cat: '#7446ee', owl: '#12aaa3', fox: '#ff7526', rabbit: '#ff4f83', crow: '#2478f2', frog: '#6cc42e', moth: '#e39a3c', goat: '#f3eeff' };

export function critter(look, { odd = false } = {}) {
  const k = new Kit({}, [1, 1, 1]); const g = k.root; const c = soft(COLORS[look] || COLORS.cat); const body = new T.Group(); g.add(body); k.cur = body;
  const eyes = [], feet = [];
  const eye = (x, y, z, r, iris, i) => k.group({ x, y, z }, (e) => {
    const big = odd && i ? 1.25 : 1; e.scale.setScalar(big); k.ball(r, shine(W), { s: [1, 1, 0.72] }); const ball = new T.Group(); e.add(ball); const was = k.cur; k.cur = ball;
    const cap = (rr, col, a) => k.mesh(new T.SphereGeometry(rr, 28, 12, 0, Math.PI * 2, 0, a), col, { rx: Math.PI / 2, s: [1, 0.74, 1], cast: false });
    cap(r * 1.02, shine(odd && i ? (iris === '#1f9dff' || iris === '#7a4df0' ? '#ffc42e' : '#1fd4ff') : iris), 0.66); cap(r * 1.04, shine(INK), 0.4); k.ball(r * 0.17, new T.MeshBasicMaterial({ color: '#fff' }), { x: r * 0.24, y: r * 0.3, z: r * 0.68, cast: false }); k.cur = was;
    eyes.push({ g: e, ball, big });
  });
  const pair = (x, y, z, r, iris) => { eye(-x, y, z, r, iris, 0); eye(x, y, z, r, iris, 1); };
  const foot = (x, col, z = 0.08) => { const was = k.cur; k.cur = g; feet.push(k.ball(0.13, soft(col), { x, y: 0.07, z, s: [1, 0.55, 1.35] })); k.cur = was; };
  const smile = (y, z, w = 0.09) => { k.ball(w, INK, { y, z, s: [1, 0.75, 0.35], cast: false }); k.ball(w * 0.6, PINK, { y: y - w * 0.32, z: z + w * 0.17, s: [1, 0.55, 0.3], cast: false }); };
  const cheeks = (x, y, z, col = PINK) => { for (const s of [-1, 1]) k.ball(0.055, soft(col), { x: s * x, y, z, s: [1.2, 0.7, 0.35], cast: false }); };
  const curve = (pts, r, col) => k.tube(pts, r, col, { cast: false });
  ({
    cat() {
      k.ball(0.42, c, { y: 0.46, s: [1, 1.02, 0.92] }); for (const s of [-1, 1]) { k.cone(0.15, 0.32, c, { x: s * 0.24, y: 0.76, rz: -s * 0.28 }); k.cone(0.085, 0.2, soft('#ff8fb8'), { x: s * 0.24, y: 0.79, z: 0.065, rz: -s * 0.28 }); k.cyl(0.13, 0.13, 0.11, soft(PINK), { x: s * 0.41, y: 0.6, rz: Math.PI / 2, mid: true }); for (const d of [0, 0.07]) curve([[s * 0.2, 0.4 - d, 0.35], [s * 0.4, 0.42 - d * 1.4, 0.34]], 0.008, W); }
      k.ring(0.41, 0.035, soft(INK), { y: 0.6, arc: Math.PI }); k.tube([[0.1, 0.2, -0.35], [0.35, 0.18, -0.55], [0.52, 0.45, -0.5], [0.42, 0.68, -0.44]], 0.065, c); pair(0.155, 0.58, 0.32, 0.15, '#ffb91f'); k.ball(0.03, PINK, { y: 0.44, z: 0.395 }); curve([[-0.08, 0.38, 0.375], [-0.04, 0.35, 0.39], [0, 0.39, 0.4], [0.04, 0.35, 0.39], [0.08, 0.38, 0.375]], 0.012, INK); foot(-0.17, '#5328c4'); foot(0.17, '#5328c4');
    },
    owl() {
      k.ball(0.43, c, { y: 0.52, s: [1, 1.12, 0.92] }); k.ball(0.3, soft('#b5efe3'), { y: 0.36, z: 0.18, s: [1, 1, 0.8] }); for (const s of [-1, 1]) { k.cone(0.12, 0.26, c, { x: s * 0.27, y: 0.84, rz: -s * 0.45 }); k.ball(0.22, soft('#088a8c'), { x: s * 0.41, y: 0.44, s: [0.4, 1.25, 0.8], rz: s * 0.2 }); } pair(0.175, 0.67, 0.31, 0.175, '#f2414f'); k.cone(0.07, 0.17, soft('#ffab1f'), { y: 0.48, z: 0.42, rx: 2.5 });
      k.lathe([[0.33, 0], [0.31, 0.1], [0.24, 0.2], [0.12, 0.26], [0, 0.27]], soft('#c07a3a'), { y: 0.9 }); k.ball(0.26, soft('#955622'), { y: 0.92, z: 0.22, s: [1.1, 0.13, 0.9] }); k.ball(0.26, soft('#955622'), { y: 0.92, z: -0.22, s: [1.1, 0.13, 0.9] }); k.ball(0.045, soft('#f2414f'), { y: 1.18 }); foot(-0.15, '#ffab1f', 0.12); foot(0.15, '#ffab1f', 0.12);
    },
    fox() {
      k.ball(0.41, c, { y: 0.48, s: [1.08, 1, 0.92] }); for (const s of [-1, 1]) { k.cone(0.16, 0.38, c, { x: s * 0.26, y: 0.76, rz: -s * 0.25 }); k.cone(0.09, 0.24, soft(INK), { x: s * 0.265, y: 0.82, z: 0.07, rz: -s * 0.25 }); k.ball(0.21, soft('#fff4e6'), { x: s * 0.17, y: 0.38, z: 0.22, s: [1, 0.8, 0.75] }); } k.ball(0.15, soft('#fff4e6'), { y: 0.42, z: 0.37, s: [0.9, 0.65, 1] }); k.ball(0.055, shine(INK), { y: 0.47, z: 0.5 }); pair(0.16, 0.6, 0.3, 0.135, '#1f9dff');
      k.group({ x: 0.1, y: 0.28, z: -0.38, rx: -0.75, rz: -0.4 }, () => { k.ball(0.2, c, { y: 0.22, s: [0.85, 1.5, 0.85] }); k.ball(0.14, soft('#fff4e6'), { y: 0.47, s: [0.9, 1.15, 0.9] }); }); k.ring(0.35, 0.075, soft('#12a8a6'), { y: 0.21, rx: Math.PI / 2 }); k.box(0.13, 0.26, 0.05, soft('#0b8b8f'), { x: 0.2, y: -0.0, z: 0.38, rz: 0.15 }); foot(-0.18, '#c74c14'); foot(0.18, '#c74c14');
    },
    rabbit() { // mushroom
      k.lathe([[0, 0.02], [0.27, 0.05], [0.31, 0.2], [0.28, 0.45], [0.24, 0.62], [0, 0.62]], soft('#fff0de')); k.lathe([[0, 0.5], [0.3, 0.5], [0.52, 0.53], [0.56, 0.6], [0.5, 0.8], [0.33, 0.99], [0.14, 1.07], [0, 1.08]], c); for (const [a, e, r] of [[0.3, 0.55, 0.1], [1.5, 0.35, 0.09], [2.7, 0.6, 0.11], [3.9, 0.3, 0.1], [5.1, 0.55, 0.12], [0.9, 1.05, 0.08], [3.3, 1.1, 0.09]]) { const R = 0.55 - e * e * 0.28; k.ball(r, soft(W), { x: Math.sin(a) * R, z: Math.cos(a) * R, y: 0.58 + e * 0.42, s: [1, 0.8, 1] }); } pair(0.125, 0.36, 0.235, 0.12, '#7a4df0'); smile(0.19, 0.29, 0.055); cheeks(0.21, 0.24, 0.23); foot(-0.13, '#e8bfa0', 0.06); foot(0.13, '#e8bfa0', 0.06);
    },
    crow() { // octopus
      k.ball(0.4, c, { y: 0.64, s: [1, 1.05, 0.95] }); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + 0.45; const [s, q] = [Math.sin(a), Math.cos(a)]; k.tube([[s * 0.18, 0.4, q * 0.18], [s * 0.34, 0.2, q * 0.34], [s * 0.46, 0.07, q * 0.46], [s * 0.6, 0.12, q * 0.6]], 0.075, i % 2 ? c : soft('#1b5bd0')); k.ball(0.075, i % 2 ? c : soft('#1b5bd0'), { x: s * 0.6, y: 0.12, z: q * 0.6 }); } pair(0.155, 0.7, 0.3, 0.145, '#ffb91f'); smile(0.5, 0.365, 0.07); cheeks(0.27, 0.56, 0.28, '#8fc7ff');
      k.group({ y: 1.0, x: 0.06, rz: -0.2 }, () => { k.cyl(0.22, 0.2, 0.1, soft('#f2414f')); k.lathe([[0.2, 0.08], [0.3, 0.14], [0.28, 0.2], [0, 0.23]], soft(W)); k.ball(0.035, shine('#ffbe26'), { y: 0.06, z: 0.21 }); });
    },
    frog() {
      k.ball(0.45, c, { y: 0.4, s: [1.05, 0.84, 0.95] }); k.ball(0.36, soft('#d3f2a4'), { y: 0.28, z: 0.15, s: [1, 0.7, 0.88] }); for (const s of [-1, 1]) k.ball(0.19, c, { x: s * 0.25, y: 0.72, z: 0.1 }); pair(0.25, 0.75, 0.2, 0.15, '#f2414f'); curve([[-0.3, 0.48, 0.32], [-0.15, 0.39, 0.41], [0, 0.365, 0.435], [0.15, 0.39, 0.41], [0.3, 0.48, 0.32]], 0.018, INK); cheeks(0.34, 0.41, 0.285, '#ff8f6b');
      k.tube([[0, 0.7, 0], [0.01, 0.85, 0], [0, 1.0, 0]], 0.02, soft('#2f7d12')); k.ball(0.13, soft('#2fbf71'), { x: -0.12, y: 1.04, s: [1.1, 0.28, 0.6], rz: 0.5 }); k.ball(0.13, soft('#3fd483'), { x: 0.12, y: 1.06, s: [1.1, 0.28, 0.6], rz: -0.45 }); foot(-0.22, '#46951a', 0.14); foot(0.22, '#46951a', 0.14);
    },
    moth() { // toast
      const s = new T.Shape(); s.moveTo(-0.3, 0.08); s.lineTo(0.3, 0.08); s.lineTo(0.31, 0.7); s.bezierCurveTo(0.48, 0.74, 0.46, 1.04, 0.24, 1.04); s.lineTo(-0.24, 1.04); s.bezierCurveTo(-0.46, 1.04, -0.48, 0.74, -0.31, 0.7);
      const cut = (d, b) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 5 }); k.mesh(cut(0.2, 0.05), c, { z: -0.13 }); k.mesh(cut(0.02, 0.02), soft('#ffdd98'), { z: 0.12, s: [0.84, 0.86, 1], y: 0.08 });
      k.ball(0.12, shine('#fff0a0'), { x: 0.02, y: 1.02, z: 0.02, s: [1.5, 0.45, 1.3] }); k.ball(0.07, shine('#fff0a0'), { x: -0.06, y: 0.94, z: 0.16, s: [0.9, 1.4, 0.4] }); pair(0.15, 0.66, 0.17, 0.135, '#12a8a6'); smile(0.46, 0.17, 0.07); cheeks(0.24, 0.5, 0.165); for (const q of [-1, 1]) k.tube([[q * 0.34, 0.5, 0], [q * 0.46, 0.42, 0.04], [q * 0.52, 0.52, 0.08]], 0.04, soft('#b96a1c')); foot(-0.15, '#b96a1c'); foot(0.15, '#b96a1c');
    },
    goat() { // ghost
      const pts = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * 1.57; pts.push([Math.sin(a) * 0.4, 0.68 + Math.cos(a) * 0.42]); } pts.push([0.41, 0.4], [0.45, 0.16]); const m = k.lathe(pts, mat(COLORS.goat, { roughness: 0.5, side: T.DoubleSide, emissive: '#b9a8ff', emissiveIntensity: 0.18 })); m.geometry = m.geometry.clone(); const q = m.geometry.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < 0.2) q.setY(i, 0.14 + Math.sin(Math.atan2(q.getX(i), q.getZ(i)) * 7) * 0.055); m.geometry.computeVertexNormals();
      for (const s of [-1, 1]) k.ball(0.12, c, { x: s * 0.45, y: 0.55, z: 0.05, s: [1.2, 0.7, 0.8], rz: s * 0.5 }); pair(0.15, 0.76, 0.32, 0.14, '#ff5d8f'); k.ball(0.055, INK, { y: 0.56, z: 0.4, s: [0.9, 1.2, 0.4] }); cheeks(0.26, 0.64, 0.325); for (const s of [-1, 1]) k.cone(0.09, 0.15, soft(PINK), { x: s * 0.09, y: 0.4, z: 0.43, rz: s * Math.PI / 2, mid: true }); k.ball(0.045, soft('#c4326a'), { y: 0.4, z: 0.45 }); body.userData.float = true;
    },
  }[look] || (() => {}))();
  return { root: g, body, eyes, feet, blink: Math.random() * 4 };
}
