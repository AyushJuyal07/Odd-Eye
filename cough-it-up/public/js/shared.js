// Shared by server and browser: the room layout, the tuning numbers, and how walking works.
// Both sides must run exactly the same walk(), or your own character will jitter.
export const TICK = 1 / 30;
export const ROOM = { w: 16, d: 12, h: 4.6 };
export const R = 0.42; // how wide a player is
export const LOOKS = ['cat', 'owl', 'fox', 'rabbit', 'crow', 'frog', 'moth', 'goat'];
export const LOOK_NAMES = { cat: 'DJ cat', owl: 'Detective owl', fox: 'Fox in a scarf', rabbit: 'Mushroom', crow: 'Octopus', frog: 'Frog', moth: 'Toast', goat: 'Ghost' };

// Everything worth tuning after a playtest lives here.
export const TUNE = {
  run: 4.7, sneak: 2, carry: 2.1, accel: 13,
  search: 1.5, keyFrom: 5, keyTo: 11, // the key turns up in the 5th to 11th place searched
   gulp: 0.35, belly: 3,
  reach: 1.35, shoveCool: 0.75, shovePush: 7.5, shoveStun: 0.5,
  shake: 2, wriggle: 0.09, wriggleDecay: 0.15, dizzy: 1.1, safe: 3, fumble: 0.9,
  throwPush: 11, throwStun: 1, spitSpeed: 12, spitStun: 0.7,
  cough: 5, fake: 3, firm: 0.9, doorReach: 1.6, jingleRange: 6, jingleEvery: 0.8,
  doorAt: [38, 50], glowAfter: 35, endAfter: 75, dive: 6,
  intro: 3.5, result: 9,
};
export const BTN = { use: 1, shove: 2, grab: 4, spit: 8, sneak: 16 };

export const PROPS = [
  { id: 'bookshelf', name: 'bookshelf', x: -5.7, z: -5.45, w: 2.5, d: 0.9 },
  { id: 'tv', name: 'TV cabinet', x: -1.5, z: -5.45, w: 2.3, d: 0.9 },
  { id: 'clock', name: 'grandfather clock', x: 3.1, z: -5.5, w: 0.95, d: 0.75 },
  { id: 'wardrobe', name: 'wardrobe', x: 5.9, z: -5.35, w: 2.2, d: 1.1 },
  { id: 'piano', name: 'piano', x: -7.4, z: -2.1, w: 1.1, d: 2.4 },
  { id: 'trunk', name: 'trunk', x: -7.3, z: 3.6, w: 1.1, d: 1.8 },
  { id: 'fridge', name: 'fridge', x: 7.35, z: -2.6, w: 1.1, d: 1.2 },
  { id: 'drawers', name: 'chest of drawers', x: 7.45, z: 3.3, w: 0.95, d: 1.9 },
  { id: 'sofa', name: 'sofa', x: -2.6, z: -1.4, w: 3.1, d: 1.3 },
  { id: 'armchair', name: 'armchair', x: 2.3, z: -1.9, w: 1.4, d: 1.3 },
  { id: 'toybox', name: 'toy box', x: 4.1, z: 1.5, w: 1.6, d: 1.05 },
  { id: 'basket', name: 'laundry basket', x: -4.7, z: 1.7, w: 1.1, d: 1.1 },
  { id: 'beanbag', name: 'beanbag', x: 0.3, z: 3.2, w: 1.6, d: 1.5 },
  { id: 'plant', name: 'plant pot', x: 7.2, z: 5.35, w: 1, d: 1 },
  { id: 'bin', name: 'bin', x: -2.6, z: 5.2, w: 0.8, d: 0.8 },
];
export const SOLIDS = PROPS.map((p) => [p.x - p.w / 2, p.x + p.w / 2, p.z - p.d / 2, p.z + p.d / 2]);
// Three places the door can appear. x,z is where you stand to use it.
export const DOORS = [{ side: 'n', x: 1.15, z: -5.2 }, { side: 'w', x: -7.2, z: 0.9 }, { side: 'e', x: 7.2, z: 0.6 }];

export const ITEMS = {
  key: { name: 'THE KEY' }, bell: { name: 'jingle bell' }, duck: { name: 'rubber duck' }, sock: { name: 'smelly sock' }, spoon: { name: 'spoon' },
  fish: { name: 'whole fish' }, dice: { name: 'giant dice' }, sponge: { name: 'sponge' },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Push a circle out of the furniture and keep it in the room. Returns true if it touched something.
export function settle(o, r = R) {
  const bx = ROOM.w / 2 - r - 0.1, bz = ROOM.d / 2 - r - 0.1; let hit = false;
  for (let pass = 0; pass < 2; pass++) {
    for (const [a, b, c, d] of SOLIDS) {
      const nx = clamp(o.x, a, b), nz = clamp(o.z, c, d); let dx = o.x - nx, dz = o.z - nz; const q = dx * dx + dz * dz;
      if (q >= r * r) continue; hit = true;
      if (q > 1e-9) { const l = Math.sqrt(q); o.x = nx + (dx / l) * r; o.z = nz + (dz / l) * r; o.nx = dx / l; o.nz = dz / l; }
      else { // right inside: leave by the nearest side that is not a wall
        const m = [[o.x - a, -1, 0], [b - o.x, 1, 0], [o.z - c, 0, -1], [d - o.z, 0, 1]].filter((s) => Math.abs(o.x + s[1] * (s[0] + r)) <= bx + 0.01 && Math.abs(o.z + s[2] * (s[0] + r)) <= bz + 0.01).sort((s, t) => s[0] - t[0])[0]; if (!m) continue; o.x += m[1] * (m[0] + r); o.z += m[2] * (m[0] + r); o.nx = m[1]; o.nz = m[2]; }
    }
    const x = clamp(o.x, -bx, bx), z = clamp(o.z, -bz, bz); if (x !== o.x) { o.nx = Math.sign(x - o.x); o.nz = 0; hit = true; } if (z !== o.z) { o.nz = Math.sign(z - o.z); o.nx = 0; hit = true; } o.x = x; o.z = z;
  }
  return hit;
}
// One step of walking. p has x, z, vx, vz, dir. Input is a direction no longer than 1.
export function walk(p, mx, mz, speed) {
  const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  const k = Math.min(1, TUNE.accel * TICK);
  p.vx += (mx * speed - p.vx) * k; p.vz += (mz * speed - p.vz) * k;
  if (l > 0.1) p.dir = Math.atan2(mx, mz);
  p.x += p.vx * TICK; p.z += p.vz * TICK; settle(p);
}
