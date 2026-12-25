// The eight players: cut-paper animal masks whose eyes can look at each other.
import { poly, C } from './rooms.js';

const eye = (x, iris, r = 11) =>
  `<g class="eye"><ellipse cx="${x}" cy="53" rx="${r}" ry="${r * 0.86}" fill="${C.bone}"/><g class="pupil"><circle class="iris" cx="${x}" cy="53" r="${r * 0.62}" fill="${iris}"/><circle cx="${x}" cy="53" r="${r * 0.34}" fill="${C.ink}"/></g></g>`;
const P = (pts, fill) => poly(pts, fill, 0, 2.5);

const DRAW = {
  cat: () => P([14, 44, 12, 6, 36, 24, 64, 24, 88, 6, 86, 44, 80, 74, 50, 94, 20, 74], '#3d3038') + P([19, 16, 21, 32, 32, 26], C.red) + P([81, 16, 79, 32, 68, 26], C.red) + P([45, 68, 55, 68, 50, 75], C.red),
  owl: () => P([16, 10, 36, 20, 64, 20, 84, 10, 90, 50, 76, 86, 50, 96, 24, 86, 10, 50], C.brown) + P([32, 32, 48, 42, 48, 66, 32, 74, 16, 64, 16, 42], C.mustard) + P([68, 32, 84, 42, 84, 64, 68, 74, 52, 66, 52, 42], C.mustard) + P([43, 64, 57, 64, 50, 82], C.red),
  fox: () => P([10, 6, 34, 24, 66, 24, 90, 6, 90, 48, 50, 96, 10, 48], '#e8792b') + P([10, 50, 34, 62, 50, 96], C.bone) + P([90, 50, 66, 62, 50, 96], C.bone) + P([43, 84, 57, 84, 50, 97], C.ink),
  rabbit: () => P([24, 40, 18, 2, 34, 0, 44, 30, 56, 30, 66, 0, 82, 2, 76, 40, 86, 62, 70, 90, 50, 96, 30, 90, 14, 62], C.bone) + P([25, 8, 32, 8, 37, 30, 30, 32], C.red) + P([75, 8, 68, 8, 63, 30, 70, 32], C.red) + P([20, 44, 46, 44, 46, 66, 24, 66], C.wine) + P([80, 44, 54, 44, 54, 66, 76, 66], C.wine) + P([45, 72, 55, 72, 50, 79], C.red),
  crow: () => P([50, 2, 60, 16, 84, 28, 90, 58, 70, 86, 30, 86, 10, 58, 16, 28, 40, 16], '#4a6b9c') + P([36, 64, 64, 64, 56, 84, 50, 100, 44, 84], C.mustard) + P([48, 66, 52, 66, 51, 92, 49, 92], C.ink),
  frog: () => P([12, 40, 20, 26, 40, 28, 50, 36, 60, 28, 80, 26, 88, 40, 94, 66, 74, 90, 26, 90, 6, 66], '#7fae4b') + P([16, 70, 50, 76, 84, 70, 82, 76, 50, 83, 18, 76], C.ink),
  moth: () => P([50, 24, 36, 0, 32, 2, 42, 26, 4, 20, 10, 62, 34, 92, 50, 80, 66, 92, 90, 62, 96, 20, 58, 26, 68, 2, 64, 0], C.mustard) + P([16, 32, 48, 36, 46, 70, 22, 66], C.wine) + P([84, 32, 52, 36, 54, 70, 78, 66], C.wine),
  goat: () => P([28, 26, 6, 24, 2, 2, 14, 14, 36, 16, 64, 16, 86, 14, 98, 2, 94, 24, 72, 26], C.brown) + P([26, 20, 74, 20, 80, 50, 64, 84, 50, 100, 36, 84, 20, 50], '#a39a86') + P([20, 34, 2, 44, 20, 50], '#8a816e') + P([80, 34, 98, 44, 80, 50], '#8a816e') + P([42, 78, 58, 78, 50, 86], C.ink),
};
const IRIS = { cat: C.mustard, owl: C.red, fox: C.teal, rabbit: C.red, crow: C.mustard, frog: C.red, moth: C.teal, goat: C.wine };

export const LOOKS = Object.keys(DRAW);
export const maskSvg = (look, odd = false) =>
  `<svg class="mask-svg" viewBox="-4 -4 108 108" aria-hidden="true">${(DRAW[look] || DRAW.cat)()}${eye(33, IRIS[look])}${eye(67, odd ? (IRIS[look] === C.mustard ? '#4fb3c4' : C.mustard) : IRIS[look], odd ? 13 : 11)}</svg>`;

// The big eye used in the title, the timer and the opening film.
export function bigEye({ iris = C.mustard, lid = C.red, white = C.bone, cls = '' } = {}) {
  const spiral = [];
  for (let i = 0; i <= 150; i++) { const a = i * 0.19; const r = 8 + (i / 150) * 66; spiral.push(`${(200 + Math.cos(a) * r).toFixed(1)},${(110 + Math.sin(a) * r).toFixed(1)}`); }
  return `<svg class="big-eye ${cls}" viewBox="0 0 400 220" aria-hidden="true">
    <g class="aperture">${poly([6, 110, 60, 56, 130, 20, 200, 8, 270, 20, 340, 56, 394, 110, 340, 164, 270, 200, 200, 212, 130, 200, 60, 164], white, 0, 6)}
      <g class="pupil"><g class="iris-group">${poly(Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * 6.283; return [200 + Math.cos(a) * 80, 110 + Math.sin(a) * 80]; }).flat(), iris, 0, 5)}
        <polyline class="spiral" points="${spiral.join(' ')}" fill="none" stroke="${C.ink}" stroke-width="5" opacity=".55"/></g>
        <circle class="pupil-dot" cx="200" cy="110" r="32" fill="${C.ink}"/><circle cx="214" cy="94" r="8" fill="${C.bone}"/></g></g>
    <g class="lashes">${[[60, 56, 34, 30], [115, 26, 98, -4], [200, 8, 200, -26], [285, 26, 302, -4], [340, 56, 366, 30]].map(([a, b, c, d]) => poly([a - 6, b, a + 6, b, c, d], C.ink, 0, 2)).join('')}</g>
  </svg>`;
}

// Turn a pair of eyes toward a point on the page, or straight ahead when no point is given.
export function lookAt(svg, x, y, reach = 5) {
  if (!svg) return;
  let gx = 0, gy = 0;
  if (x != null) {
    const b = svg.getBoundingClientRect();
    const dx = x - (b.left + b.width / 2), dy = y - (b.top + b.height / 2), d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, d / 80) * reach;
    gx = (dx / d) * k; gy = (dy / d) * k * 0.7;
  }
  svg.style.setProperty('--gx', gx.toFixed(1) + 'px');
  svg.style.setProperty('--gy', gy.toFixed(1) + 'px');
}
