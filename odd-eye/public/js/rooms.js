// The five rooms. Shared by the server (which picks details) and the client (which draws them).
// Everything here returns plain SVG strings, so no browser is needed to import it.

export const C = {
  ink: '#2a1458', bone: '#fffaf0', red: '#ff5561', mustard: '#ffc42e',
  teal: '#1fc0bd', night: '#3f5be0', wine: '#d8407f', moss: '#3fbf74', brown: '#b8683a',
};

// ---- soft toy drawing helpers -------------------------------------------------
// Every shape gets round corners. Raised shapes (depth > 0) also get a light top, a darker foot and a shadow.
const f1 = (n) => Math.round(n * 10) / 10;

function round(pts, r) {
  const n = pts.length / 2; let d = '';
  for (let i = 0; i < n; i++) {
    const at = (k) => [pts[((k + n) % n) * 2], pts[((k + n) % n) * 2 + 1]];
    const [px, py] = at(i - 1), [x, y] = at(i), [nx, ny] = at(i + 1);
    const a = Math.hypot(px - x, py - y) || 1, b = Math.hypot(nx - x, ny - y) || 1; const q = Math.min(r, a * 0.42, b * 0.42);
    d += `${i ? 'L' : 'M'}${f1(x + ((px - x) / a) * q)} ${f1(y + ((py - y) / a) * q)}Q${f1(x)} ${f1(y)} ${f1(x + ((nx - x) / b) * q)} ${f1(y + ((ny - y) / b) * q)}`;
  }
  return d + 'Z';
}
const lift = (tag, at, fill, depth) => (depth ? `<${tag} ${at} fill="${C.ink}" opacity=".22" transform="translate(0 ${f1(depth * 1.3)})"/>` : '') + `<${tag} ${at} fill="${fill}"/>` + (depth ? `<${tag} ${at} fill="url(#soft)"/>` : '');
export const poly = (pts, fill, depth = 0, r = 12) => lift('path', `d="${round(pts, r)}"`, fill, depth);
const rect = (x, y, w, h, fill, depth = 0, r = 12) => poly([x, y, x + w, y, x + w, y + h, x, y + h], fill, depth, r);
const disc = (cx, cy, rx, fill, depth = 0, ry = rx) => lift('ellipse', `cx="${f1(cx)}" cy="${f1(cy)}" rx="${rx}" ry="${ry}"`, fill, depth);
function bar(x1, y1, x2, y2, w, fill, depth = 0) {
  const l = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [nx, ny] = [(-(y2 - y1) / l) * (w / 2), ((x2 - x1) / l) * (w / 2)];
  return poly([x1 + nx, y1 + ny, x2 + nx, y2 + ny, x2 - nx, y2 - ny, x1 - nx, y1 - ny], fill, depth, w / 2);
}
const text = (x, y, s, size, fill, rot = 0) =>
  `<text x="${x}" y="${y}" font-family="Titan One, Impact, sans-serif" font-size="${size}" fill="${fill}" text-anchor="middle" transform="rotate(${rot} ${x} ${y})">${s}</text>`;
const beam = (pts, o = 0.16, fill = C.mustard) => `<polygon points="${pts}" fill="${fill}" opacity="${o}"/>`;
const g = (transform, body) => `<g transform="${transform}">${body}</g>`;
const obj = (key, body) => `<g class="obj" data-k="${key}">${body}</g>`;

const crescent = (x, y, r, bg, fill = C.bone) => disc(x, y, r, fill) + disc(x + r * 0.5, y - r * 0.2, r * 0.86, bg);
const star = (x, y, r, fill, depth = 0) => {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? r * 0.45 : r;
    p.push(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  return poly(p, fill, depth, r * 0.2);
};
// A person with no features: just a coat, a hat and a stare.
const figure = (x, y, s, fill, eyes = C.bone) => g(`translate(${x} ${y}) scale(${s})`,
  poly([-48, 0, -40, -74, -16, -92, 16, -92, 40, -74, 48, 0], fill) + disc(0, -112, 21, fill, 0, 25)
  + poly([-38, -126, 38, -126, 34, -134, -34, -134], fill) + poly([-22, -130, 22, -130, 17, -162, -17, -162], fill)
  + disc(-8, -112, 3.6, eyes) + disc(8, -112, 3.6, eyes));
const catShape = (x, y, s, fill, eye = C.mustard) => g(`translate(${x} ${y}) scale(${s})`,
  poly([-30, 0, -34, -42, -18, -66, 18, -66, 34, -42, 30, 0], fill) + poly([-24, -60, -27, -108, -10, -90, 10, -90, 27, -108, 24, -60, 0, -50], fill)
  + bar(28, -4, 58, -20, 10, fill) + bar(56, -16, 62, -56, 9, fill) + disc(-10, -76, 4.5, eye) + disc(10, -76, 4.5, eye));

const base = (wall, floor, y = 520) => `<rect width="1200" height="700" fill="${wall}"/>` + poly([-20, y, 1220, y - 8, 1220, 830, -20, 830], floor);
const frame = (x, y, w, h, outer, inner, d = 8) => rect(x - w / 2, y - h / 2, w, h, outer, d) + rect(x - w / 2 + 14, y - h / 2 + 14, w - 28, h - 28, inner);
const legs = (x, y, w, h, fill) => bar(x + 16, y, x + 6, y + h, 13, fill) + bar(x + w - 16, y, x + w - 6, y + h, 13, fill);

// ---- rooms ----------------------------------------------------------------------
// detail = { label, at:[x,y,radius], vague:[lines], opts:{ value: spoken line } }
export const ROOMS = [
  {
    id: 'study', name: 'The Study', line: 'Nobody has read in here for years.', colors: [C.red, C.ink, C.mustard],
    details: {
      clock: { label: 'Clock', at: [600, 122, 82], vague: ['The clock bothers me.', 'I know what time it is.'], opts: { three: 'The clock says three.', nine: 'The clock says nine.', midnight: 'The clock says midnight.' } },
      painting: { label: 'Painting', at: [262, 196, 128], vague: ['Not my taste in art.', 'Someone framed that on purpose.'], opts: { ship: 'There is a ship in the painting.', mountain: 'The painting shows a mountain.', eye: 'The painting is of an eye.' } },
      window: { label: 'Window', at: [950, 212, 138], vague: ['I would close those curtains.', 'I keep looking at the window.'], opts: { figure: 'Someone is standing outside the window.', moon: 'You can see the moon outside.', bird: 'There is a bird at the window.' } },
      lamp: { label: 'Desk lamp', at: [446, 372, 82], vague: ['The light in here is strange.', 'I noticed the lamp.'], opts: { on: 'The desk lamp is on.', off: 'The desk lamp is off.' } },
      books: { label: 'Books', at: [716, 400, 66], vague: ['Someone was reading.', 'I counted the books.'], opts: { two: 'There are two books on the desk.', five: 'There are five books on the desk.' } },
      candles: { label: 'Candles', at: [590, 398, 62], vague: ['It smells of wax.', 'Fire hazard.'], opts: { one: 'There is one candle.', three: 'There are three candles.' } },
      chair: { label: 'Chair', at: [205, 470, 120], vague: ['I would not sit there.', 'That chair has been used.'], opts: { empty: 'Nothing is on the chair.', hat: 'Someone left a hat on the chair.', cat: 'A cat is sitting on the chair.' } },
      plant: { label: 'Plant', at: [1068, 484, 108], vague: ['Poor plant.', 'Somebody owns a plant.'], opts: { alive: 'The plant is healthy.', dead: 'The plant is dead.' } },
      rug: { label: 'Rug', at: [610, 632, 118], vague: ['The rug ties it together.', 'I looked at the floor.'], opts: { stripes: 'The rug has stripes.', spots: 'The rug has spots.' } },
    },
    draw(v) {
      const hands = { three: [90, 0], nine: [270, 0], midnight: [0, 0] }[v.clock];
      const hand = (deg, l, w) => { const a = ((deg - 90) * Math.PI) / 180; return bar(600, 122, 600 + Math.cos(a) * l, 122 + Math.sin(a) * l, w, C.ink); };
      const stack = [['#1f6f6b', 128], [C.bone, 108], [C.red, 122], [C.mustard, 98], [C.night, 112]];
      const n = v.books === 'two' ? 2 : 5;
      return base(C.red, C.ink)
        + [60, 420, 780, 1140].map((x) => rect(x, -10, 56, 532, '#f04556')).join('')
        + rect(-10, 494, 1220, 26, '#c22f62')
        + obj('rug', disc(610, 632, 330, C.bone, 6, 52, 30) + (v.rug === 'stripes'
          ? [-200, -100, 0, 100, 200].map((d) => poly([610 + d - 24, 588 + Math.abs(d) * 0.05, 610 + d + 24, 588 + Math.abs(d) * 0.05, 610 + d + 34, 676 - Math.abs(d) * 0.05, 610 + d - 34, 676 - Math.abs(d) * 0.05], C.teal)).join('')
          : [[-220, 0], [-120, 20], [-120, -22], [0, 0], [110, 22], [110, -22], [215, 0]].map(([x, y]) => disc(610 + x, 632 + y, 25, C.teal, 0, 13)).join('')))
        + obj('painting', frame(262, 196, 230, 190, C.ink, v.painting === 'eye' ? C.mustard : C.bone, 10) + {
          ship: rect(162, 226, 200, 50, C.teal) + poly([206, 226, 318, 226, 296, 254, 226, 254], C.ink) + bar(262, 226, 262, 136, 6, C.ink) + poly([268, 140, 314, 212, 268, 212], C.red) + poly([256, 150, 256, 212, 220, 212], C.red),
          mountain: disc(318, 146, 17, C.mustard) + poly([162, 276, 238, 140, 292, 224, 316, 186, 362, 276], C.night) + poly([238, 140, 217, 178, 238, 170, 257, 176], C.bone),
          eye: poly([176, 196, 220, 158, 262, 146, 304, 158, 348, 196, 304, 234, 262, 246, 220, 234], C.bone) + disc(262, 196, 40, C.red) + disc(262, 196, 18, C.ink),
        }[v.painting])
        + obj('window', frame(950, 212, 216, 270, C.ink, C.night, 10)
          + (v.window === 'figure' ? figure(950, 334, 1.25, '#1a1050') : v.window === 'moon' ? disc(978, 166, 40, C.bone) + disc(966, 158, 7, '#d9d3f0') + disc(990, 180, 9, '#d9d3f0')
            : poly([890, 262, 930, 232, 962, 226, 976, 206, 996, 214, 1010, 222, 994, 228, 980, 262, 944, 274], '#1a1050') + disc(985, 218, 3.5, C.mustard) + bar(850, 278, 1050, 270, 8, '#1a1050'))
          + rect(944, 90, 12, 246, C.ink) + rect(856, 206, 188, 10, C.ink)
          + poly([812, 62, 868, 62, 852, 210, 820, 372, 790, 372], C.mustard, 8) + poly([1032, 62, 1088, 62, 1110, 372, 1080, 372, 1048, 210], C.mustard, 8) + rect(796, 50, 308, 22, C.ink, 5))
        + obj('clock', disc(600, 122, 72, C.ink, 9) + disc(600, 122, 58, C.bone) + [0, 90, 180, 270].map((d) => { const a = (d * Math.PI) / 180; return disc(600 + Math.cos(a) * 47, 122 + Math.sin(a) * 47, 4, C.red); }).join('')
          + hand(hands[0], 30, 9) + hand(hands[1], 44, 5) + disc(600, 122, 6, C.red))
        + obj('chair', rect(130, 352, 150, 164, C.teal, 8) + rect(116, 466, 178, 56, '#0f9197', 8) + legs(120, 520, 170, 70, C.bone)
          + (v.chair === 'hat' ? poly([146, 466, 264, 466, 254, 452, 156, 452], C.ink, 4) + poly([172, 454, 238, 454, 230, 408, 180, 408], C.ink) + rect(174, 440, 62, 10, C.red) : v.chair === 'cat' ? catShape(204, 468, 0.95, C.ink) : ''))
        + legs(380, 446, 440, 150, C.brown) + rect(360, 430, 480, 28, C.brown, 10) + rect(650, 456, 130, 44, '#8a4a2b')
        + obj('lamp', (v.lamp === 'on' ? beam('404,356 488,356 560,430 350,430', 0.75) + beam('404,356 488,356 690,520 210,520', 0.14) : '')
          + bar(446, 430, 446, 330, 8, C.ink) + disc(446, 429, 30, C.ink, 0, 7) + poly([416, 306, 476, 306, 496, 360, 396, 360], v.lamp === 'on' ? C.mustard : '#7c6a9c', 5))
        + obj('candles', (v.candles === 'one' ? [[590, 58]] : [[556, 40], [590, 58], [624, 30]]).map(([x, h]) => rect(x - 9, 430 - h, 18, h, C.bone, 3) + poly([x - 7, 430 - h - 6, x, 430 - h - 32, x + 7, 430 - h - 6], C.mustard, 0, 2)).join(''))
        + obj('books', stack.slice(0, n).map(([c, w], i) => rect(716 - w / 2 + (i % 2) * 8, 412 - i * 19, w, 18, c, 3)).join(''))
        + obj('plant', (v.plant === 'alive'
          ? [[-74, -96], [-46, -140], [0, -162], [46, -140], [74, -96]].map(([x, y]) => poly([1068, 500, 1068 + x * 0.35 - 16, 500 + y * 0.55, 1068 + x, 500 + y, 1068 + x * 0.6 + 16, 500 + y * 0.5], C.moss, 4)).join('')
          : bar(1068, 500, 1060, 400, 6, C.brown) + bar(1062, 420, 1106, 440, 5, C.brown) + bar(1064, 440, 1022, 456, 5, C.brown) + poly([1106, 436, 1122, 474, 1100, 462], C.brown) + poly([1022, 452, 1006, 490, 1028, 476], C.brown) + poly([1120, 588, 1150, 580, 1140, 596], C.brown) + poly([986, 590, 1010, 582, 1006, 598], C.brown))
          + poly([1018, 496, 1118, 496, 1104, 588, 1032, 588], C.mustard, 8) + rect(1010, 486, 116, 20, '#f39a1b'));
    },
  },

  {
    id: 'kitchen', name: 'The Kitchen', line: 'Dinner was interrupted.', colors: [C.teal, C.bone, C.red],
    details: {
      knives: { label: 'Knives', at: [262, 150, 120], vague: ['I counted the knives.', 'I would not cook in here.'], opts: { two: 'There are two knives on the rack.', four: 'There are four knives on the rack.' } },
      calendar: { label: 'Calendar', at: [462, 158, 74], vague: ['The date means something.', 'Somebody should turn the page.'], opts: { thirteen: 'The calendar says 13.', thirtyone: 'The calendar says 31.' } },
      window: { label: 'Window', at: [742, 176, 118], vague: ['The weather suits the mood.', 'I looked outside.'], opts: { rain: 'It is raining outside.', sun: 'The sun is out.', moon: 'It is night outside.' } },
      cupboard: { label: 'Cupboard', at: [1010, 168, 122], vague: ['The cupboard makes me nervous.', 'Check the cupboard.'], opts: { shut: 'The cupboard is shut.', open: 'The cupboard is open and empty.', eyes: 'Something is looking out of the cupboard.' } },
      kettle: { label: 'Kettle', at: [1000, 366, 78], vague: ['I could use some tea.', 'The kettle caught my eye.'], opts: { red: 'The kettle is red.', yellow: 'The kettle is yellow.' } },
      light: { label: 'Hanging lamp', at: [590, 330, 72], vague: ['That lamp is not right.', 'I looked up.'], opts: { still: 'The lamp hangs straight.', swinging: 'The lamp is swinging.' } },
      cake: { label: 'Cake', at: [506, 462, 72], vague: ['I would try the cake.', 'Someone had a birthday.'], opts: { whole: 'Nobody has touched the cake.', cut: 'A slice of cake is missing.' } },
      plates: { label: 'Plates', at: [330, 482, 74], vague: ['The table is set.', 'I know how many were expected.'], opts: { one: 'The table is set for one.', two: 'The table is set for two.' } },
      under: { label: 'Under the table', at: [500, 598, 92], vague: ['Check under the table.', 'I looked down.'], opts: { nothing: 'Nothing is under the table.', cat: 'A cat is under the table.', shoe: 'There is one shoe under the table.' } },
    },
    draw(v) {
      const tiles = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) tiles.push(poly([i * 110 - 60, 520 + j * 62, i * 110 + 50, 520 + j * 62, i * 110 + 40, 582 + j * 62, i * 110 - 70, 582 + j * 62], C.ink, 0, 3));
      const kn = v.knives === 'two' ? [200, 320] : [176, 233, 290, 347];
      const sw = v.light === 'swinging' ? 'rotate(12 590 -10)' : '';
      return base(C.teal, C.bone) + tiles.join('') + rect(-10, 494, 1220, 26, '#0e8f98')
        + [0, 1, 2, 3, 4, 5].map((i) => rect(i * 220 - 20, 296, 208, 6, '#3fd6d0')).join('')
        + obj('knives', rect(134, 80, 256, 26, C.brown, 7) + kn.map((x) => rect(x - 8, 100, 16, 48, C.ink) + poly([x - 13, 146, x + 13, 146, x + 11, 214, x - 11, 240], C.bone, 5, 3)).join(''))
        + obj('calendar', rect(406, 92, 112, 132, C.bone, 8) + rect(406, 92, 112, 32, C.red) + text(462, 200, v.calendar === 'thirteen' ? '13' : '31', 76, C.ink))
        + obj('window', frame(742, 176, 196, 204, C.bone, { rain: '#7fb8e6', sun: C.mustard, moon: C.night }[v.window], 8) + ({
          rain: [[676, 104], [712, 140], [750, 100], [790, 132], [690, 190], [728, 220], [770, 190], [806, 218]].map(([x, y]) => bar(x, y, x - 12, y + 34, 5, C.bone)).join(''),
          sun: disc(742, 176, 42, C.red) + [0, 45, 90, 135, 180, 225, 270, 315].map((d) => { const a = (d * Math.PI) / 180; return bar(742 + Math.cos(a) * 52, 176 + Math.sin(a) * 52, 742 + Math.cos(a) * 70, 176 + Math.sin(a) * 70, 8, C.red); }).join(''),
          moon: crescent(742, 160, 40, C.night) + star(700, 120, 9, C.bone) + star(790, 222, 9, C.bone),
        })[v.window] + rect(737, 88, 10, 178, C.bone))
        + obj('cupboard', rect(900, 74, 220, 188, C.mustard, 9) + (v.cupboard === 'shut' ? rect(912, 86, 94, 164, '#f39a1b') + rect(1014, 86, 94, 164, '#f39a1b') + disc(994, 170, 6, C.ink) + disc(1026, 170, 6, C.ink)
          : rect(914, 88, 192, 160, C.ink) + rect(914, 164, 192, 8, C.brown) + poly([914, 88, 866, 68, 866, 272, 914, 248], '#f39a1b', 5) + poly([1106, 88, 1154, 68, 1154, 272, 1106, 248], '#f39a1b', 5)
          + (v.cupboard === 'eyes' ? [[974, 130], [1040, 130]].map(([x, y]) => disc(x, y, 21, C.bone, 0, 14) + disc(x, y, 7, C.red)).join('') : '')))
        + rect(820, 420, 400, 100, '#d8dcf5') + rect(806, 400, 420, 26, C.ink, 6) + [836, 966, 1096].map((x) => rect(x, 438, 112, 72, C.bone) + disc(x + 56, 456, 6, C.ink)).join('')
        + obj('kettle', (() => { const k = v.kettle === 'red' ? C.red : C.mustard; return poly([948, 402, 960, 340, 1036, 340, 1052, 402], k, 6) + poly([1040, 366, 1084, 334, 1092, 346, 1048, 388], k) + bar(962, 340, 970, 304, 9, C.ink) + bar(970, 306, 1028, 306, 9, C.ink) + bar(1028, 304, 1034, 340, 9, C.ink) + disc(998, 336, 9, C.ink); })())
        + obj('under', `<rect x="400" y="545" width="200" height="110" fill="transparent"/>` + (v.under === 'cat' ? catShape(500, 640, 0.85, C.red, C.bone) : v.under === 'shoe' ? poly([452, 644, 456, 598, 492, 604, 508, 622, 552, 630, 554, 644], C.red, 5) + rect(452, 642, 104, 7, C.ink) : ''))
        + legs(240, 520, 520, 158, C.brown) + poly([216, 502, 784, 502, 808, 536, 192, 536], C.red, 10)
        + obj('light', g(sw, bar(590, -10, 590, 274, 6, C.ink) + beam('544,330 636,330 742,506 438,506', 0.3) + poly([562, 272, 618, 272, 652, 332, 528, 332], C.ink, 6) + disc(590, 334, 20, C.mustard, 0, 12)))
        + obj('cake', disc(506, 505, 82, C.bone, 4, 11) + (v.cake === 'whole' ? rect(446, 446, 120, 56, C.wine) + rect(442, 432, 128, 22, C.bone) : rect(446, 446, 66, 56, C.wine) + rect(442, 432, 70, 22, C.bone) + rect(506, 446, 8, 56, C.mustard)) + [458, 480].map((x) => rect(x, 412, 7, 22, C.mustard)).join(''))
        + obj('plates', (v.plates === 'one' ? [[330]] : [[284], [378]]).map(([x]) => disc(x, 506, 42, C.bone, 4, 12) + disc(x, 506, 26, '#d9d3f0', 0, 7) + bar(x + 50, 520, x + 50, 474, 5, C.bone)).join(''));
    },
  },

  {
    id: 'nursery', name: 'The Nursery', line: 'It has been quiet for a long time.', colors: [C.night, C.mustard, C.bone],
    details: {
      mobile: { label: 'Mobile', at: [300, 200, 106], vague: ['The thing over the crib is turning.', 'I looked up at the mobile.'], opts: { stars: 'Stars hang from the mobile.', moons: 'Moons hang from the mobile.', fish: 'Fish hang from the mobile.' } },
      crib: { label: 'Crib', at: [300, 442, 128], vague: ['I do not like the crib.', 'I checked the crib.'], opts: { empty: 'The crib is empty.', eyes: 'Something is in the crib.' } },
      window: { label: 'Window', at: [620, 178, 118], vague: ['Nice night.', 'I noticed the moon.'], opts: { full: 'It is a full moon.', crescent: 'It is a crescent moon.' } },
      balloon: { label: 'Balloon', at: [812, 220, 76], vague: ['There was a party.', 'The balloon is still floating.'], opts: { red: 'The balloon is red.', yellow: 'The balloon is yellow.' } },
      door: { label: 'Door', at: [1050, 300, 180], vague: ['I am watching the door.', 'That door worries me.'], opts: { shut: 'The door is shut.', ajar: 'The door is open.', hand: 'There is a hand on the door.' } },
      toy: { label: 'Rocking chair', at: [806, 440, 98], vague: ['The rocking chair moved.', 'I would not touch that chair.'], opts: { doll: 'A doll sits in the rocking chair.', bear: 'A bear sits in the rocking chair.', nothing: 'The rocking chair is empty.' } },
      blocks: { label: 'Letter blocks', at: [548, 594, 96], vague: ['The blocks spell something.', 'I can read the blocks.'], opts: { abc: 'The blocks say ABC.', run: 'The blocks say RUN.' } },
      marks: { label: 'Height marks', at: [470, 408, 82], vague: ['Someone was growing up here.', 'I counted the marks on the wall.'], opts: { three: 'There are three height marks on the wall.', six: 'There are six height marks on the wall.' } },
    },
    draw(v) {
      const hang = { stars: (x, y) => star(x, y, 22, C.mustard, 3), moons: (x, y) => crescent(x, y, 18, C.night, C.bone), fish: (x, y) => disc(x - 3, y, 20, C.red, 0, 11) + poly([x + 12, y, x + 30, y - 12, x + 30, y + 12], C.red) }[v.mobile];
      return base(C.night, C.brown) + [90, 290, 490, 690, 890, 1090].map((x, i) => star(x, 60 + (i % 2) * 330, 13, '#6a86f5')).join('') + rect(-10, 492, 1220, 28, '#2f45b5')
        + disc(620, 612, 380, C.wine, 0, 60, 30) + disc(620, 612, 330, '#ea62a0', 0, 48, 30)
        + obj('window', disc(620, 178, 112, C.bone, 9, 112, 22) + disc(620, 178, 96, '#232f96', 0, 96, 22) + (v.window === 'full' ? disc(620, 172, 50, C.bone) + disc(604, 160, 9, '#d9d3f0') + disc(636, 186, 12, '#d9d3f0') : crescent(612, 176, 50, '#232f96')) + bar(620, 80, 620, 276, 8, C.bone) + bar(522, 214, 718, 214, 8, C.bone))
        + beam('560,280 690,280 860,700 420,700', 0.1, C.bone)
        + obj('marks', bar(446, 330, 446, 490, 4, C.bone) + (v.marks === 'three' ? [352, 404, 456] : [340, 366, 392, 418, 444, 470]).map((y, i) => bar(446, y, 484 - (i % 2) * 10, y, 6, C.bone)).join(''))
        + obj('mobile', bar(300, -10, 300, 118, 4, C.bone) + bar(204, 132, 396, 112, 9, C.bone) + [[214, 132, 206], [300, 120, 246], [386, 114, 192]].map(([x, y, y2]) => bar(x, y, x, y2, 3, C.bone) + hang(x, y2 + 12)).join(''))
        + obj('crib', rect(172, 390, 256, 112, '#232f96') + (v.crib === 'eyes' ? disc(300, 470, 74, '#120a3a', 0, 60) + disc(274, 448, 14, C.bone, 0, 10) + disc(326, 448, 14, C.bone, 0, 10) + disc(274, 448, 5, C.red) + disc(326, 448, 5, C.red) : '') + rect(172, 484, 256, 22, C.bone)
          + [184, 222, 260, 300, 340, 378, 416].map((x) => bar(x, 376, x, 520, 11, C.mustard, 3)).join('') + rect(156, 362, 288, 22, C.mustard, 7) + rect(156, 508, 288, 24, C.mustard, 7) + bar(170, 366, 170, 572, 18, C.mustard, 4) + bar(430, 366, 430, 572, 18, C.mustard, 4))
        + obj('balloon', bar(812, 272, 800, 400, 3, C.bone) + disc(812, 210, 48, v.balloon === 'red' ? C.red : C.mustard, 7, 60) + poly([802, 280, 812, 266, 822, 280], v.balloon === 'red' ? C.red : C.mustard) + disc(794, 188, 9, C.bone, 0, 15))
        + obj('door', rect(948, 128, 208, 394, C.bone, 6) + rect(964, 146, 176, 376, '#1a1050')
          + (v.door === 'shut' ? rect(964, 146, 176, 376, C.red) + rect(988, 176, 128, 130, '#d63c55') + rect(988, 336, 128, 150, '#d63c55') + disc(984, 330, 10, C.mustard)
            : poly([1140, 146, 1056, 176, 1056, 548, 1140, 522], C.red, 4) + poly([1122, 188, 1076, 204, 1076, 326, 1122, 318], '#d63c55') + disc(1068, 350, 8, C.mustard)
            + (v.door === 'hand' ? [0, 1, 2, 3].map((i) => bar(1020 - i * 2, 282 + i * 17, 1078, 288 + i * 17, 12, C.bone)).join('') + disc(1018, 310, 24, C.bone, 0, 34) + bar(1010, 316, 968, 350, 26, C.bone) : '')))
        + obj('toy', poly([752, 356, 858, 356, 864, 480, 746, 480], C.brown, 6) + [772, 804, 836].map((x) => rect(x - 6, 368, 12, 100, '#8a4a2b')).join('')
          + ({ nothing: '', doll: poly([772, 484, 788, 424, 824, 424, 840, 484], C.bone, 4) + disc(806, 398, 27, '#f0c9a0') + poly([776, 402, 780, 370, 806, 362, 834, 370, 836, 402, 822, 384, 790, 384], C.ink) + disc(797, 400, 4, C.ink) + disc(816, 400, 4, C.ink) + poly([800, 412, 812, 412, 806, 418], C.red, 0, 1),
            bear: disc(784, 384, 13, C.mustard) + disc(828, 384, 13, C.mustard) + disc(806, 452, 36, C.mustard, 4) + disc(806, 404, 30, C.mustard) + disc(806, 414, 12, C.bone, 0, 9) + disc(796, 398, 4, C.ink) + disc(816, 398, 4, C.ink) + disc(806, 410, 4, C.ink) })[v.toy]
          + rect(738, 480, 136, 18, C.brown, 5) + bar(752, 496, 742, 546, 11, C.brown) + bar(860, 496, 870, 546, 11, C.brown) + poly([716, 536, 760, 552, 852, 552, 898, 534, 896, 546, 856, 566, 756, 566, 716, 550], C.brown))
        + obj('blocks', [...(v.blocks === 'abc' ? 'ABC' : 'RUN')].map((l, i) => g(`rotate(${[-4, 3, -2][i]} ${478 + i * 70} 594)`, rect(446 + i * 70, 562, 62, 62, [C.mustard, C.bone, C.red][i], 6) + text(477 + i * 70, 611, l, 50, C.ink))).join(''));
    },
  },

  {
    id: 'motel', name: 'Room at the Motel', line: 'Checkout was yesterday.', colors: [C.mustard, C.brown, C.teal],
    details: {
      number: { label: 'Door number', at: [142, 214, 74], vague: ['I remember the room number.', 'One nail is loose on that number.'], opts: { six: 'The door number is 6.', nine: 'The door number is 9.' } },
      chain: { label: 'Door chain', at: [214, 334, 58], vague: ['I checked the lock.', 'I am not sure we are safe.'], opts: { on: 'The door chain is on.', off: 'The door chain is hanging loose.' } },
      sign: { label: 'Sign outside', at: [438, 190, 134], vague: ['The sign outside keeps buzzing.', 'I can read the sign.'], opts: { vacancy: 'The sign says VACANCY.', full: 'The sign says FULL.' } },
      picture: { label: 'Picture', at: [766, 176, 92], vague: ['The picture bothers me.', 'Who hung that picture?'], opts: { upright: 'The tree in the picture is the right way up.', flipped: 'The picture is upside down.' } },
      tv: { label: 'Television', at: [1052, 380, 108], vague: ['Turn that thing off.', 'I looked at the TV.'], opts: { off: 'The TV is off.', static: 'The TV shows static.', face: 'There is a face on the TV.' } },
      bed: { label: 'Bed', at: [726, 470, 170], vague: ['I am not sleeping there.', 'I looked at the bed.'], opts: { made: 'The bed is neatly made.', lump: 'Someone is under the blanket.' } },
      phone: { label: 'Phone', at: [444, 420, 66], vague: ['I would not answer the phone.', 'I noticed the phone.'], opts: { on: 'The phone is on the hook.', off: 'The phone is off the hook.' } },
      cases: { label: 'Suitcases', at: [292, 548, 92], vague: ['Someone was leaving.', 'I counted the luggage.'], opts: { one: 'There is one suitcase.', two: 'There are two suitcases.' } },
      shoes: { label: 'Shoes', at: [1036, 632, 78], vague: ['Someone is barefoot.', 'I noticed the shoes.'], opts: { heels: 'There is a pair of red heels.', boots: 'There is a pair of boots.' } },
    },
    draw(v) {
      const zig = []; for (let i = 0; i < 9; i++) zig.push(poly([i * 150 - 40, 500, i * 150 + 35, 446, i * 150 + 110, 500], '#f39a1b'));
      const tree = rect(706, 124, 120, 104, C.bone) + rect(706, 200, 120, 28, C.mustard) + bar(766, 212, 766, 176, 9, C.ink) + poly([766, 126, 800, 184, 732, 184], C.moss);
      return base(C.mustard, C.brown) + zig.join('') + rect(-10, 496, 1220, 24, '#d9801c')
        + rect(36, 88, 212, 434, C.ink, 8) + rect(50, 102, 184, 420, C.teal) + rect(74, 296, 136, 196, '#0f9197')
        + obj('number', disc(142, 214, 50, C.bone, 5) + text(142, 246, v.number === 'six' ? '6' : '9', 92, C.red))
        + disc(210, 392, 12, C.mustard, 3)
        + obj('chain', rect(236, 316, 34, 18, C.bone) + rect(184, 316, 24, 18, C.bone) + (v.chain === 'on' ? [192, 206, 220, 234, 248].map((x, i) => disc(x, 327 + Math.sin((i / 4) * Math.PI) * 14, 6, C.bone)).join('') : [334, 346, 358, 370, 382].map((y) => disc(254, y, 6, C.bone)).join('')))
        + obj('sign', frame(438, 190, 252, 196, C.ink, '#2a1f6b', 9) + bar(438, 288, 438, 220, 10, '#7c86c8') + rect(330, 134, 216, 94, C.red, 5) + rect(340, 144, 196, 74, '#2a1f6b') + text(438, 197, v.sign === 'vacancy' ? 'VACANCY' : 'FULL', v.sign === 'vacancy' ? 37 : 56, C.red) + rect(306, 88, 30, 206, C.bone, 4) + rect(540, 88, 30, 206, C.bone, 4))
        + obj('picture', rect(692, 110, 148, 132, C.ink, 8) + g(v.picture === 'flipped' ? 'rotate(180 766 176)' : '', tree))
        + obj('phone', rect(388, 452, 116, 20, C.ink, 6) + rect(398, 470, 96, 86, '#8a4a2b') + disc(446, 512, 6, C.mustard) + poly([412, 454, 424, 420, 468, 420, 480, 454], C.red, 4) + disc(446, 438, 12, C.bone)
          + (v.phone === 'on' ? poly([398, 424, 402, 400, 490, 400, 494, 424, 474, 424, 470, 412, 422, 412, 418, 424], C.red) : bar(480, 450, 520, 480, 4, C.red) + bar(520, 480, 510, 540, 4, C.red) + g('rotate(80 512 560)', poly([478, 572, 482, 548, 542, 548, 546, 572, 528, 572, 526, 560, 498, 560, 496, 572], C.red))))
        + obj('bed', rect(548, 330, 26, 236, C.ink, 5) + rect(560, 456, 356, 74, C.bone, 9) + rect(576, 424, 96, 40, '#ffffff', 4)
          + (v.bed === 'made' ? poly([676, 440, 920, 440, 924, 540, 676, 540], C.wine, 4) + rect(676, 440, 34, 100, '#ea62a0') : poly([660, 540, 664, 432, 706, 392, 752, 398, 792, 372, 846, 392, 886, 424, 926, 446, 928, 540], C.wine, 6) + disc(646, 428, 22, C.ink) + bar(716, 420, 770, 470, 5, '#a82c6c') + bar(800, 396, 846, 466, 5, '#a82c6c'))
          + rect(562, 530, 356, 24, C.ink) + rect(906, 436, 18, 130, C.ink))
        + obj('tv', bar(1032, 292, 996, 228, 5, C.ink) + bar(1068, 292, 1106, 222, 5, C.ink) + rect(954, 290, 200, 156, C.wine, 9) + rect(970, 306, 136, 122, { off: '#1a1050', static: '#aab4d8', face: C.bone }[v.tv]) + disc(1130, 330, 9, C.bone) + disc(1130, 360, 9, C.bone)
          + ({ off: poly([984, 318, 1016, 318, 990, 360, 984, 360], '#3b2c85'), static: [0, 1, 2, 3, 4, 5, 6].map((i) => rect(972 + ((i * 37) % 40), 312 + i * 16, 60 + ((i * 23) % 34), 7, i % 2 ? C.ink : C.bone)).join(''), face: disc(1016, 350, 10, C.ink, 0, 15) + disc(1060, 350, 10, C.ink, 0, 15) + poly([1006, 390, 1038, 402, 1070, 390, 1038, 416], C.ink) })[v.tv]
          + rect(938, 446, 232, 20, C.ink, 6) + legs(944, 464, 220, 96, C.ink))
        + obj('cases', (v.cases === 'two' ? rect(286, 486, 86, 128, C.red, 7) + rect(312, 470, 34, 18, C.ink) + rect(286, 506, 86, 9, C.ink) : '') + rect(212, 524, 134, 96, C.teal, 8) + rect(256, 506, 46, 20, C.ink) + rect(236, 524, 11, 96, C.bone) + rect(312, 524, 11, 96, C.bone))
        + obj('shoes', (v.shoes === 'heels' ? [980, 1050] : [980, 1052]).map((x) => v.shoes === 'heels' ? poly([x, 616, x + 14, 612, x + 34, 640, x + 62, 648, x + 62, 656, x + 28, 656, x + 10, 634, x + 8, 658, x + 1, 658], C.red, 4, 2) : poly([x, 594, x + 32, 594, x + 32, 630, x + 60, 638, x + 62, 658, x, 658], C.ink, 4, 2) + rect(x, 602, 32, 7, C.mustard)).join(''));
    },
  },

  {
    id: 'train', name: 'The Night Train', line: 'There are no stops on this line.', colors: [C.moss, C.wine, C.mustard],
    details: {
      view: { label: 'View outside', at: [600, 234, 170], vague: ['I have been here before.', 'I keep staring out of the window.'], opts: { hills: 'We are passing hills.', city: 'We are passing a city.', sea: 'I can see the sea.' } },
      curtain: { label: 'Curtain', at: [828, 226, 92], vague: ['I would draw the curtain.', 'The curtain is the odd part.'], opts: { tied: 'The right curtain is tied back.', loose: 'The right curtain hangs loose.' } },
      luggage: { label: 'Luggage rack', at: [220, 118, 110], vague: ['That is strange luggage.', 'I looked at the rack.'], opts: { trunk: 'There is a trunk on the rack.', cage: 'There is a birdcage on the rack.', nothing: 'The luggage rack is empty.' } },
      lever: { label: 'Emergency lever', at: [1010, 140, 76], vague: ['I am near the emergency lever.', 'Do not touch the lever.'], opts: { up: 'The emergency lever is up.', down: 'Someone pulled the emergency lever down.' } },
      passenger: { label: 'Passenger', at: [214, 380, 140], vague: ['I would change seats.', 'I do not trust who I am sitting with.'], opts: { man: 'A man in a hat sits on the left.', nobody: 'The left seat is empty.', bandage: 'The passenger has a bandaged face.' } },
      paper: { label: 'Newspaper', at: [996, 420, 98], vague: ['I read the headline.', 'The news is not good.'], opts: { gone: 'The headline says GONE.', found: 'The headline says FOUND.' } },
      cups: { label: 'Cups', at: [544, 434, 62], vague: ['The tea is getting cold.', 'I looked at the table.'], opts: { one: 'There is one cup on the table.', two: 'There are two cups on the table.' } },
      lamp: { label: 'Table lamp', at: [662, 412, 66], vague: ['The lamp is flickering.', 'I noticed the lampshade.'], opts: { red: 'The lampshade is red.', cream: 'The lampshade is cream.' } },
      ticket: { label: 'Floor', at: [600, 634, 80], vague: ['Someone dropped something.', 'I looked at the floor.'], opts: { ticket: 'There is a ticket on the floor.', key: 'There is a key on the floor.', glove: 'There is a glove on the floor.' } },
    },
    draw(v) {
      const seat = (x) => rect(x, 270, 300, 230, C.wine, 10) + [50, 125, 200, 250].map((d, i) => (i < 3 ? rect(x + d, 284, 7, 170, '#a82c6c') : '')).join('') + rect(x - 10, 462, 320, 74, '#ea62a0', 8) + rect(x + 4, 534, 292, 50, C.ink);
      return base(C.moss, '#7a3f8f', 540) + rect(-10, 250, 1220, 14, C.mustard) + rect(-10, 514, 1220, 28, '#26945a')
        + obj('view', rect(384, 76, 432, 316, C.ink, 10) + rect(402, 94, 396, 280, v.view === 'sea' ? '#bfeaff' : C.night) + ({
          hills: disc(690, 150, 30, C.bone) + poly([402, 290, 480, 214, 560, 268, 650, 196, 730, 262, 798, 226, 798, 374, 402, 374], '#3348c0') + poly([402, 330, 520, 290, 660, 326, 798, 296, 798, 374, 402, 374], '#232f96') + bar(470, 330, 470, 270, 5, '#232f96') + bar(470, 288, 452, 270, 4, '#232f96') + bar(470, 296, 490, 276, 4, '#232f96'),
          city: [[412, 220, 56], [474, 160, 62], [544, 240, 48], [600, 130, 70], [678, 206, 54], [740, 170, 58]].map(([x, y, w], i) => rect(x, y, w, 374 - y, '#232f96') + [0, 1, 2, 3].map((k) => (y + 24 + k * 36 < 356 ? rect(x + 10 + ((k + i) % 2) * (w - 34), y + 20 + k * 36, 13, 15, C.mustard, 0, 2) : '')).join('')).join(''),
          sea: disc(520, 200, 44, C.red) + rect(402, 244, 396, 130, C.teal) + [[430, 276], [540, 300], [660, 270], [480, 340], [620, 346], [720, 322]].map(([x, y]) => bar(x, y, x + 60, y, 6, C.bone)).join('') + poly([676, 246, 736, 246, 722, 262, 688, 262], C.ink) + poly([704, 244, 704, 200, 730, 240], C.ink),
        })[v.view] + rect(402, 180, 396, 9, C.ink))
        + poly([372, 66, 446, 66, 430, 200, 400, 250, 424, 400, 366, 400], C.mustard, 7) + rect(388, 240, 34, 14, C.red)
        + obj('curtain', v.curtain === 'tied' ? poly([754, 66, 828, 66, 834, 400, 776, 400, 800, 250, 770, 200], C.mustard, 7) + rect(778, 240, 36, 14, C.red) : poly([700, 66, 828, 66, 836, 404, 800, 394, 768, 406, 734, 394, 694, 404], C.mustard, 7) + [728, 764, 800].map((x) => bar(x, 76, x + 4, 390, 5, '#f39a1b')).join(''))
        + rect(352, 48, 496, 24, C.ink, 5)
        + obj('luggage', rect(84, 176, 272, 14, C.mustard, 5) + [100, 220, 340].map((x) => bar(x, 178, x, 222, 7, C.mustard)).join('') + `<rect x="110" y="60" width="220" height="112" fill="transparent"/>`
          + ({ nothing: '', trunk: rect(126, 92, 188, 84, C.brown, 7) + rect(156, 92, 14, 84, C.mustard) + rect(270, 92, 14, 84, C.mustard) + rect(204, 120, 32, 24, C.ink), cage: disc(220, 172, 62, C.ink, 0, 7) + [-54, -34, -12, 12, 34, 54].map((d) => bar(220 + d, 170, 220 + d * 0.4, 78, 4, C.bone)).join('') + disc(220, 74, 11, C.bone) + rect(166, 124, 108, 5, C.bone) + disc(220, 146, 14, C.red, 0, 11) + poly([232, 142, 246, 148, 232, 152], C.mustard, 0, 1) })[v.luggage])
        + obj('lever', rect(950, 78, 120, 124, C.bone, 7) + text(1010, 192, 'STOP', 27, C.red) + disc(1010, 128, 12, C.ink) + (v.lever === 'up' ? bar(1010, 128, 1010, 88, 12, C.red) + disc(1010, 90, 13, C.red) : bar(1010, 128, 1046, 158, 12, C.red) + disc(1048, 160, 13, C.red)))
        + seat(60) + seat(842)
        + obj('passenger', `<rect x="90" y="280" width="240" height="190" fill="transparent"/>` + (v.passenger === 'nobody' ? '' : poly([112, 500, 128, 386, 176, 362, 250, 362, 298, 386, 314, 500], v.passenger === 'man' ? C.ink : C.night, 6) + disc(214, 324, 38, C.bone, 0, 44)
          + (v.passenger === 'man' ? poly([148, 306, 280, 306, 270, 290, 158, 290], C.ink) + poly([176, 294, 252, 294, 244, 246, 184, 246], C.ink) + rect(180, 278, 68, 12, C.red) + disc(200, 326, 4, C.ink) + disc(228, 326, 4, C.ink) + bar(202, 346, 226, 346, 4, C.ink) + poly([206, 366, 222, 366, 226, 430, 214, 444, 202, 430], C.red)
            : [298, 316, 338, 354].map((y, i) => bar(178, y, 250, y + (i % 2 ? -9 : 9), 5, '#b5aee0')).join('') + disc(230, 324, 7, C.red))))
        + obj('paper', g('rotate(-5 996 420)', rect(908, 360, 176, 120, C.bone, 7) + text(996, 404, v.paper === 'gone' ? 'GONE' : 'FOUND', 46, C.ink) + [420, 434, 448, 462].map((y) => rect(922, y, 66, 6, '#b5aee0', 0, 1) + rect(1002, y, 66, 6, '#b5aee0', 0, 1)).join('')))
        + obj('ticket', disc(600, 640, 96, '#55286e', 0, 18) + ({ ticket: g('rotate(-9 600 630)', rect(556, 612, 90, 38, C.mustard, 3) + rect(628, 612, 5, 38, C.ink) + rect(566, 624, 46, 6, C.ink)), key: disc(568, 632, 18, C.mustard, 0, 14) + disc(568, 632, 8, '#55286e', 0, 6) + bar(584, 632, 648, 632, 8, C.mustard) + bar(630, 632, 630, 648, 8, C.mustard) + bar(644, 632, 644, 646, 8, C.mustard), glove: g('rotate(75 600 632)', poly([582, 664, 580, 626, 584, 598, 592, 598, 594, 620, 598, 592, 606, 592, 607, 620, 612, 598, 619, 600, 618, 630, 628, 616, 634, 622, 620, 650, 616, 664], C.red, 0, 2)) })[v.ticket])
        + bar(600, 474, 600, 584, 22, C.ink) + rect(470, 458, 264, 24, C.bone, 9)
        + obj('cups', (v.cups === 'one' ? [544] : [510, 576]).map((x) => disc(x, 457, 28, '#d9d3f0', 0, 5) + poly([x - 18, 424, x + 18, 424, x + 12, 454, x - 12, 454], C.teal, 3) + bar(x + 16, 432, x + 26, 442, 5, C.teal)).join(''))
        + obj('lamp', bar(662, 456, 662, 410, 8, C.ink) + disc(662, 457, 22, C.ink, 0, 6) + beam('634,410 690,410 720,458 604,458', 0.5) + poly([642, 366, 682, 366, 700, 412, 624, 412], v.lamp === 'red' ? C.red : C.bone, 5));
    },
  },
];

export const roomById = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export const roomSvg = (id, view, extra = '', tall = false) =>
  `<svg viewBox="0 0 1200 ${tall ? 800 : 700}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${roomById[id].name}"><defs><linearGradient id="soft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a1458" stop-opacity=".2"/></linearGradient><radialGradient id="room-light" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a1458" stop-opacity=".28"/></radialGradient></defs>${roomById[id].draw(view)}<rect width="1200" height="${tall ? 800 : 700}" fill="url(#room-light)" pointer-events="none"/>${extra}</svg>`;
