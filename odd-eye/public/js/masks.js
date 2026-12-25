// The eight players: squishy little creatures whose eyes can look at each other.
// Order of layers matters: .skin can be hidden so that only the eyes show in the dark.
const INK = '#2a1458', WHITE = '#fffdfa';
const p = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const o = (cx, cy, rx, ry, fill, extra = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const line = (d, w = 4, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const foot = (x, c) => o(x, 130, 12, 7, c);
const cheeks = (y, a, b, c = '#ff6f91') => o(a, y, 6.5, 4, c, 'opacity=".7"') + o(b, y, 6.5, 4, c, 'opacity=".7"');
const smile = (x, y, w = 9) => `<g class="mouth"><path d="M${x - w} ${y}Q${x} ${y + w * 1.5} ${x + w} ${y}Z" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M${x - w * 0.45} ${y + w * 0.6}Q${x} ${y + w * 0.1} ${x + w * 0.45} ${y + w * 0.6}Q${x} ${y + w * 0.95} ${x - w * 0.45} ${y + w * 0.6}Z" fill="#ff6f91"/></g>`;

// color, shade (feet and patterns), body outline, eyes [x1, x2, y, radius], iris, back layer, front layer
const CAST = {
  cat: { c: '#7a4df0', s: '#5a2fcb', iris: '#ffc42e', eyes: [41, 79, 72, 17],
    body: 'M60 40C78 40 102 50 104 84C105 114 90 128 60 128C30 128 15 114 16 84C18 50 42 40 60 40Z',
    back: (k) => `<g class="tail">${line('M98 112C122 112 120 84 110 78', 11, k.c)}</g>` + p('M20 66C14 40 16 22 22 18C28 16 42 32 52 42Z', k.c) + p('M100 66C106 40 104 22 98 18C92 16 78 32 68 42Z', k.c) + p('M25 48C22 34 24 28 26 28C29 28 36 36 40 42Z', '#ff8fb8') + p('M95 48C98 34 96 28 94 28C91 28 84 36 80 42Z', '#ff8fb8'),
    front: (k) => p('M54 40L60 56L66 40Z', k.s) + p('M44 42L47 53L52 41Z', k.s) + p('M76 42L73 53L68 41Z', k.s) + line('M8 92L22 94M8 102L22 101M112 92L98 94M112 102L98 101', 2.5, k.s) + line('M50 96Q55 102 60 96Q65 102 70 96', 3.5) + line('M20 66C26 26 94 26 100 66', 7) + o(17, 76, 8, 14, '#ff5d8f') + o(103, 76, 8, 14, '#ff5d8f') + p('M55 91H65L60 96Z', '#ff8fb8', 'stroke="#ff8fb8" stroke-width="2" stroke-linejoin="round"') },
  owl: { c: '#18bdb4', s: '#0b8f96', iris: '#ff5561', eyes: [38, 82, 64, 22],
    body: 'M60 30C96 26 108 52 106 84C104 116 88 128 60 128C32 128 16 116 14 84C12 52 24 26 60 30Z',
    back: (k) => p('M18 50C10 30 14 16 20 18C32 24 44 28 52 34Z', k.c) + p('M102 50C110 30 106 16 100 18C88 24 76 28 68 34Z', k.c) + p('M18 74C2 84 4 106 16 114Z', k.s) + p('M102 74C118 84 116 106 104 114Z', k.s),
    front: () => o(60, 108, 27, 20, '#b8f3e6') + line('M46 104Q50 109 54 104M66 104Q70 109 74 104M56 114Q60 119 64 114', 3, '#18bdb4') + p('M52 80Q60 74 68 80Q65 94 60 96Q55 94 52 80Z', '#ffb01f') + p('M28 40C30 10 90 10 92 40Q60 30 28 40Z', '#c9803f') + p('M56 16C40 18 34 28 34 37L42 35C44 26 48 20 56 16ZM64 16C80 18 86 28 86 37L78 35C76 26 72 20 64 16Z', '#a2602a') + p('M16 46C18 34 102 34 104 46Q60 32 16 46Z', '#a2602a') + o(60, 13, 5, 4, '#ff5561') },
  fox: { c: '#ff7a2b', s: '#d9541a', iris: '#1fa7ff', eyes: [42, 78, 74, 15],
    body: 'M60 42C84 42 112 66 108 94C106 118 88 128 60 128C32 128 14 118 12 94C8 66 36 42 60 42Z',
    back: (k) => `<g class="tail">${p('M96 116C124 122 132 92 116 66C116 84 104 92 92 98Z', k.c)}${p('M123 88C125 78 121 72 116 66C115 77 111 83 106 88C112 92 118 92 123 88Z', '#fff4e6')}</g>` + p('M18 76C8 44 12 20 20 16C32 20 48 38 54 48Z', k.c) + p('M102 76C112 44 108 20 100 16C88 20 72 38 66 48Z', k.c) + p('M22 54C18 38 20 30 23 29C30 33 38 42 42 48Z', INK) + p('M98 54C102 38 100 30 97 29C90 33 82 42 78 48Z', INK),
    front: () => p('M12 92C26 88 44 92 60 100C76 92 94 88 108 92C107 118 88 128 60 128C32 128 13 118 12 92Z', '#fff4e6') + o(60, 98, 7, 5.5, INK) + smile(60, 105, 6) + p('M15 108Q60 128 105 108L102 121Q60 138 18 121Z', '#18bdb4') + p('M74 120L92 116L98 138L82 140Z', '#0b8f96') },
  rabbit: { c: '#fff0de', tint: '#ff6b98', s: '#e8bfa0', iris: '#7a4df0', eyes: [44, 76, 88, 15], // a mushroom
    body: 'M60 58C88 58 98 78 98 98C98 120 86 129 60 129C34 129 22 120 22 98C22 78 32 58 60 58Z', back: () => '',
    front: () => p('M2 62C2 24 32 4 60 4C88 4 118 24 118 62C118 74 86 71 60 71C34 71 2 74 2 62Z', '#ff5f8f') + p('M2 62C2 58 2 54 4 50C22 62 98 62 116 50C118 54 118 58 118 62C118 74 86 71 60 71C34 71 2 74 2 62Z', '#e33f78') + o(60, 26, 14, 11, WHITE) + o(28, 42, 9, 8, WHITE) + o(93, 41, 10, 8, WHITE) + o(38, 18, 5, 4, WHITE) + smile(60, 108, 7) + cheeks(107, 32, 88) },
  crow: { c: '#2f86ff', s: '#1b5fd6', iris: '#ffc42e', eyes: [42, 78, 64, 17], feet: false, // an octopus at sea
    body: 'M60 24C94 24 108 46 104 72C102 90 94 102 84 104H36C26 102 18 90 16 72C12 46 26 24 60 24Z',
    back: (k) => line('M30 92C30 114 20 122 4 114', 14, k.s) + line('M90 92C90 114 100 122 116 114', 14, k.s) + line('M44 96C44 122 34 130 24 130', 14, k.c) + line('M76 96C76 122 86 130 96 130', 14, k.c) + line('M60 96C60 118 58 128 60 131', 14, k.s),
    front: () => smile(60, 86, 8) + cheeks(84, 26, 94, '#8fc7ff') + p('M36 28C34 8 80 0 88 20L86 30Q60 18 38 34Z', WHITE) + p('M34 30Q60 14 90 24L91 33Q62 23 37 40Z', '#ff5561') + o(62, 14, 4, 4, '#ffc42e') },
  frog: { c: '#7fd13b', s: '#4fa31c', iris: '#ff5561', eyes: [32, 88, 48, 18],
    body: 'M60 58C98 54 116 76 114 98C112 120 92 128 60 128C28 128 8 120 6 98C4 76 22 54 60 58Z',
    back: (k) => o(32, 50, 24, 24, k.c) + o(88, 50, 24, 24, k.c),
    front: (k) => o(60, 118, 36, 11, '#d6f5a8') + `<g class="mouth">${line('M28 86Q60 112 92 86', 5)}</g>` + cheeks(88, 18, 102, '#ff8f6b') + line('M60 60C60 48 60 42 60 34', 4, '#3b8712') + p('M60 38C44 38 38 28 40 20C54 20 60 28 60 38Z', '#2fbf71') + p('M60 36C74 36 82 26 80 16C66 16 60 26 60 36Z', '#3fd483') + o(54, 76, 2, 2.5, k.s) + o(66, 76, 2, 2.5, k.s) + o(100, 72, 4, 3, k.s) + o(107, 81, 3, 2.5, k.s) },
  moth: { c: '#e2902f', tint: '#ffc42e', s: '#b96a1c', iris: '#18bdb4', eyes: [42, 78, 62, 17], // a slice of toast
    body: 'M22 52C2 46 4 14 32 14H88C116 14 118 46 98 52V114C98 124 92 129 84 129H36C28 129 22 124 22 114Z',
    back: (k) => `<g class="wing l">${line('M26 88C12 92 4 86 0 76', 8, k.s)}</g><g class="wing r">${line('M94 88C108 92 116 86 120 76', 8, k.s)}</g>`,
    front: () => p('M30 46C14 42 16 22 34 22H86C104 22 106 42 90 46V112C90 118 87 121 82 121H38C33 121 30 118 30 112Z', '#ffdc93') + p('M46 14C44 6 78 4 80 14L76 34C74 42 70 34 66 34C60 34 62 46 56 46C50 46 52 34 48 32Z', '#fff3a8') + smile(60, 88, 8) + cheeks(85, 36, 84) + o(44, 110, 2.5, 2, '#e2902f') + o(78, 106, 2.5, 2, '#e2902f') + o(66, 114, 2, 1.6, '#e2902f') },
  goat: { c: '#f1ecff', s: '#a99be0', iris: '#ff5d8f', eyes: [42, 78, 62, 17], feet: false, // a ghost dressed for dinner
    body: 'M60 20C94 20 106 48 106 80V118C106 130 96 132 89 122C83 114 77 114 71 122C65 131 55 131 49 122C43 114 37 114 31 122C24 132 14 130 14 118V80C14 48 26 20 60 20Z',
    back: (k) => p('M20 78C4 74 -4 86 2 94C10 98 20 96 24 90Z', k.c) + p('M100 78C116 74 124 86 118 94C110 98 100 96 96 90Z', k.c),
    front: () => `<g class="mouth">${o(60, 86, 6, 7.5, INK)}${o(60, 89, 3.5, 3.5, '#ff6f91')}</g>` + cheeks(80, 28, 92) + p('M58 104L40 95V115ZM62 104L80 95V115Z', '#ff5d8f', 'stroke="#ff5d8f" stroke-width="4" stroke-linejoin="round"') + o(60, 105, 5.5, 5.5, '#c4326a') },
};

export const LOOKS = Object.keys(CAST);
export const colorOf = (look) => (CAST[look] || CAST.cat).tint || (CAST[look] || CAST.cat).c;
export const NAMES = { cat: 'DJ cat', owl: 'Detective owl', fox: 'Fox in a scarf', rabbit: 'Mushroom', crow: 'Octopus', frog: 'Frog', moth: 'Toast', goat: 'Ghost' };

const eye = (x, y, r, iris, odd) => `<g class="eye"><circle cx="${x}" cy="${y}" r="${r}" fill="${WHITE}"/><g class="pupil"><circle class="iris" cx="${x}" cy="${y}" r="${r * 0.62}" fill="${iris}"/>${odd ? `<circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="none" stroke="${WHITE}" stroke-width="2.5" stroke-dasharray="4 4"/>` : ''}<circle cx="${x}" cy="${y}" r="${r * 0.38}" fill="${INK}"/><circle cx="${x + r * 0.2}" cy="${y - r * 0.24}" r="${r * 0.17}" fill="${WHITE}"/></g></g><path class="lid" d="M${x - r * 0.8} ${y}Q${x} ${y + r * 0.9} ${x + r * 0.8} ${y}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;

function critter(look, odd, box) {
  const k = CAST[look] || CAST.cat; const [a, b, y, r] = k.eyes;
  return `<svg class="mask-svg" viewBox="${box}" aria-hidden="true"><g class="skin">${k.feet === false ? '' : foot(42, k.s) + foot(78, k.s)}</g><g class="bod"><g class="skin">${k.back(k)}${p(k.body, k.c)}${p('M30 60C34 48 44 44 52 44C44 50 38 56 35 66C33 72 28 68 30 60Z', '#fff', 'opacity=".28"')}${k.front(k)}</g>${eye(a, y, r, k.iris)}${eye(b, y, odd ? r * 1.25 : r, odd ? (['#1fa7ff', '#18bdb4', '#7a4df0'].includes(k.iris) ? '#ffc42e' : '#1fd4ff') : k.iris, odd)}</g></svg>`;
}
export const maskSvg = (look, odd = false) => critter(look, odd, '-8 -2 138 142');
// Just the face, for small sizes.
export const faceSvg = (look, odd = false) => critter(look, odd, '6 28 108 92');

// The big eye used in the logo, the timer and the dark.
export function bigEye({ iris = '#ffc42e', round = false, cls = '' } = {}) {
  const shape = round ? 'M200 12C262 12 304 54 304 110C304 166 262 208 200 208C138 208 96 166 96 110C96 54 138 12 200 12Z' : 'M8 110C70 6 330 6 392 110C330 214 70 214 8 110Z';
  const ticks = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 6.283; return `M${(200 + Math.cos(a) * 44).toFixed(1)} ${(110 + Math.sin(a) * 44).toFixed(1)}L${(200 + Math.cos(a) * 58).toFixed(1)} ${(110 + Math.sin(a) * 58).toFixed(1)}`; }).join('');
  return `<svg class="big-eye ${cls}" viewBox="${round ? '88 2 224 216' : '0 0 400 220'}" aria-hidden="true"><g class="aperture"><path d="${shape}" fill="${WHITE}" stroke="${INK}" stroke-width="16"/><g class="pupil"><circle cx="200" cy="110" r="66" fill="${iris}"/><path class="spiral" d="${ticks}" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75"/><circle cx="200" cy="110" r="34" fill="${INK}"/><circle cx="215" cy="93" r="11" fill="${WHITE}"/></g></g></svg>`;
}

// Turn a pair of eyes toward a point on the page, or straight ahead when no point is given.
export function lookAt(svg, x, y, reach = 6) {
  if (!svg) return;
  let gx = 0, gy = 0;
  if (x != null) {
    const b = svg.getBoundingClientRect();
    const dx = x - (b.left + b.width / 2), dy = y - (b.top + b.height / 2), d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, d / 80) * reach;
    gx = (dx / d) * k; gy = (dy / d) * k * 0.85;
  }
  svg.style.setProperty('--gx', gx.toFixed(1) + 'px');
  svg.style.setProperty('--gy', gy.toFixed(1) + 'px');
}
