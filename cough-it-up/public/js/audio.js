// All sound is synthesised here: no audio files to download.
let ctx, master, wet, noiseBuf, loop, mood = null, step = 0, nextAt = 0;
const LEVEL = 0.6;
let muted = localStorage.getItem('cough.muted') === '1';

export function build(context, out) { // also used to render sound offline in tests
  ctx = context; master = ctx.createGain(); master.gain.value = muted ? 0 : LEVEL;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
  master.connect(comp).connect(out);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // a small, bright room so plucks do not sound dry
  const n = ctx.sampleRate * 1.1; const ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < n; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4; }
  const conv = ctx.createConvolver(); conv.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.22; wet.connect(conv).connect(master);
}
export function unlock() {
  if (!ctx) { const c = new (window.AudioContext || window.webkitAudioContext)(); build(c, c.destination); }
  if (ctx.state === 'suspended') ctx.resume();
}
export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted; localStorage.setItem('cough.muted', muted ? '1' : '0');
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : LEVEL, ctx.currentTime, 0.05);
  return muted;
}

// ---- instruments ----
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
function tone(freq, at, len, { type = 'sine', vol = 0.2, to, cut = 9000, attack = 0.004, send = 0.3 } = {}) {
  const osc = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  osc.type = type; osc.frequency.setValueAtTime(freq, at); if (to) osc.frequency.exponentialRampToValueAtTime(to, at + len);
  f.type = 'lowpass'; f.frequency.value = cut;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  osc.connect(f).connect(g).connect(master);
  if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(wet); }
  osc.start(at); osc.stop(at + len + 0.05); return osc;
}
function hiss(at, len, { from = 1000, to = from, vol = 0.15, q = 1, type = 'bandpass' } = {}) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.02, len / 3)); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f).connect(g).connect(master); s.start(at, Math.random() * 0.5); s.stop(at + len + 0.05);
}
// wooden bar: a round note plus the bright knock of the mallet
const marimba = (n, at, vol = 0.2) => { tone(hz(n), at, 0.55, { vol }); tone(hz(n) * 3.93, at, 0.09, { vol: vol * 0.35 }); };
const pizz = (n, at, vol = 0.3) => { tone(hz(n), at, 0.32, { type: 'triangle', vol, cut: 900, send: 0.12 }); tone(hz(n) * 2, at, 0.1, { vol: vol * 0.25, send: 0 }); };
const bell = (n, at, vol = 0.12) => { tone(hz(n), at, 1.3, { vol, send: 0.8 }); tone(hz(n) * 2.76, at, 0.5, { vol: vol * 0.3, send: 0.8 }); };
const whistle = (n, at, len, vol = 0.07) => { const o = tone(hz(n) * 0.97, at, len, { vol, attack: 0.03, send: 0.6, to: hz(n) }); const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = 6; g.gain.value = hz(n) * 0.008; l.connect(g).connect(o.frequency); l.start(at); l.stop(at + len); };
const kick = (at, vol = 0.5) => tone(130, at, 0.2, { vol, to: 45, send: 0 });
const clap = (at, vol = 0.14) => [0, 0.012, 0.026].forEach((d) => hiss(at + d, 0.08, { from: 1700, vol, q: 0.8 }));
const shake = (at, vol = 0.03) => hiss(at, 0.05, { from: 7000, vol, type: 'highpass' });
const run = (ns, t, gap, play, vol) => ns.forEach((n, i) => play(n, t + i * gap, vol));

const FX = {
  wipe: (t) => { hiss(t, 0.2, { from: 500, to: 1800, vol: 0.1 }); tone(220, t, 0.16, { vol: 0.16, to: 420 }); },
  thud: (t) => { kick(t, 0.6); marimba(48, t, 0.22); hiss(t, 0.05, { from: 600, vol: 0.2 }); },
  tap: (t) => { marimba(77, t, 0.14); hiss(t, 0.02, { from: 2600, vol: 0.1 }); },
  pop: (t) => { tone(260, t, 0.1, { vol: 0.24, to: 780 }); hiss(t + 0.05, 0.03, { from: 3000, vol: 0.07 }); },
  hop: (t) => { tone(330, t, 0.13, { vol: 0.16, to: 700 }); tone(500, t + 0.22, 0.08, { vol: 0.12, to: 240 }); },
  step: (t) => { tone(190 + Math.random() * 60, t, 0.05, { vol: 0.05, to: 120, send: 0 }); },
  near: (t) => tone(hz(84), t, 0.09, { vol: 0.045 }),
  tick: (t) => { marimba(84, t, 0.12); shake(t, 0.06); },
  turn: (t) => run([72, 77, 81], t, 0.09, bell, 0.14),
  gaze: (t) => tone(620, t, 0.16, { vol: 0.12, to: 980, attack: 0.03 }),
  flicker: (t) => [0, 0.08, 0.2, 0.26].forEach((d, i) => { hiss(t + d, 0.04, { from: 2600, vol: 0.14, q: 3 }); tone(i % 2 ? 180 : 240, t + d, 0.05, { type: 'square', vol: 0.05, cut: 1400 }); }),
  lights: (t) => { kick(t, 0.5); hiss(t, 0.03, { from: 2200, vol: 0.3 }); run([65, 69, 72, 77, 81, 84], t + 0.08, 0.055, marimba, 0.2); bell(89, t + 0.42, 0.14); },
  sting: (t) => { run([62, 65, 68, 71], t, 0.05, marimba, 0.24); kick(t + 0.22, 0.6); [50, 56, 62].forEach((n) => tone(hz(n), t + 0.22, 0.9, { type: 'triangle', vol: 0.14, cut: 1500 })); },
  title: (t) => { kick(t, 0.6); run([65, 69, 72, 77], t, 0.08, marimba, 0.22); clap(t + 0.4); [53, 60, 65, 69].forEach((n) => pizz(n, t + 0.4, 0.2)); },
  win: (t) => { run([65, 69, 72, 77, 76, 77, 81, 84], t, 0.1, marimba, 0.24); [0, 0.4, 0.8].forEach((d) => { kick(t + d); clap(t + d + 0.2); }); [65, 69, 72, 77].forEach((n) => bell(n + 12, t + 0.85, 0.09)); },
  roll: (t) => { for (let i = 0; i < 34; i++) { const at = t + 2.9 * (1 - (1 - i / 34) ** 1.6); hiss(at, 0.05, { from: 300 + i * 14, vol: 0.05 + i * 0.004, q: 1.2 }); if (i % 4 === 0) pizz(50 + i / 4, at, 0.16); } },
  gulp: (t) => { tone(420, t, 0.1, { vol: 0.2, to: 170 }); tone(150, t + 0.11, 0.16, { vol: 0.34, to: 330, send: 0.1 }); },
  shove: (t) => { hiss(t, 0.12, { from: 500, to: 2200, vol: 0.13 }); },
  bonk: (t) => { tone(310, t, 0.16, { type: 'triangle', vol: 0.34, to: 90, send: 0.1 }); hiss(t, 0.05, { from: 900, vol: 0.24 }); },
  grab: (t) => { tone(200, t, 0.16, { vol: 0.24, to: 620 }); hiss(t, 0.06, { from: 1500, vol: 0.12 }); },
  rattle: (t) => { for (let i = 0; i < 3; i++) { hiss(t + i * 0.055, 0.03, { from: 2300 + Math.random() * 2000, vol: 0.09, q: 4 }); } tone(150 + Math.random() * 60, t, 0.1, { type: 'triangle', vol: 0.1, to: 260, send: 0 }); },
  wriggle: (t) => tone(520 + Math.random() * 260, t, 0.07, { vol: 0.09, to: 880 }),
  spill: (t) => { [0, 0.06, 0.13, 0.19].forEach((d, i) => marimba([79, 74, 82, 70][i], t + d, 0.16)); tone(110, t, 0.3, { type: 'sawtooth', vol: 0.12, to: 60, cut: 600 }); },
  burp: (t) => { const o = tone(96, t, 0.45, { type: 'sawtooth', vol: 0.26, to: 62, cut: 520, send: 0.2 }); const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = 27; g.gain.value = 26; l.connect(g).connect(o.frequency); l.start(t); l.stop(t + 0.45); },
  cough: (t) => { for (const d of [0, 0.16]) { hiss(t + d, 0.09, { from: 900, to: 420, vol: 0.3, q: 1.2 }); tone(230, t + d, 0.09, { type: 'sawtooth', vol: 0.1, to: 120, cut: 900, send: 0.1 }); } },
  spit: (t) => { hiss(t, 0.07, { from: 2600, to: 900, vol: 0.2 }); tone(700, t, 0.1, { vol: 0.14, to: 240 }); },
  rummage: (t) => { hiss(t, 0.06, { from: 700 + Math.random() * 900, vol: 0.12 }); if (Math.random() < 0.4) marimba(55 + Math.floor(Math.random() * 12), t, 0.08); },
  key: (t) => { run([77, 81, 84, 89, 93], t, 0.07, bell, 0.15); kick(t, 0.4); },
  door: (t) => { kick(t, 0.9); hiss(t, 0.3, { from: 260, vol: 0.3 }); [41, 48, 53].forEach((n) => tone(hz(n), t + 0.05, 1.1, { type: 'sawtooth', vol: 0.12, cut: 900 })); run([65, 69, 72], t + 0.35, 0.12, marimba, 0.24); },
  unlock: (t) => { marimba(60, t, 0.3); kick(t + 0.1, 0.8); run([72, 76, 79, 84, 88], t + 0.12, 0.07, marimba, 0.24); clap(t + 0.12); clap(t + 0.4); },
  blink: (t) => { tone(420, t, 0.09, { vol: 0.16, to: 190 }); hiss(t, 0.04, { from: 900, vol: 0.08 }); },
};
export function fx(name, delay = 0) { if (ctx && !muted) FX[name](ctx.currentTime + delay); }
// A few bright pings, quieter the further away the belly is.
export function jingle(vol) { if (!ctx || muted) return; const t = ctx.currentTime; [96, 100, 103, 98].forEach((n, i) => { tone(hz(n), t + i * 0.05, 0.22, { vol: 0.11 * vol, send: 0.5 }); tone(hz(n) * 2.4, t + i * 0.05, 0.08, { vol: 0.05 * vol }); }); }

// Everyone has a voice. It is nonsense, but it is always the same nonsense.
const VOICE = { cat: 74, owl: 62, fox: 69, rabbit: 81, crow: 66, frog: 53, moth: 78, goat: 57 };
export function babble(look, text) {
  if (!ctx || muted) return;
  let t = ctx.currentTime + 0.04; const base = VOICE[look] ?? 68; const n = Math.min(11, Math.ceil(text.length / 3.4));
  for (let i = 0; i < n; i++) {
    const c = text.charCodeAt((i * 3) % text.length); const last = i === n - 1; const f = hz(base + (c % 6) - 2 + (last && text.endsWith('?') ? 5 : 0));
    tone(f, t, 0.085, { type: 'square', vol: 0.035, to: f * (c % 2 ? 1.12 : 0.9), cut: 700 + (c % 5) * 420, attack: 0.012, send: 0.15 });
    tone(f / 2, t, 0.08, { type: 'triangle', vol: 0.05, attack: 0.012, send: 0 }); t += 0.07 + (c % 3) * 0.012;
  }
}

// ---- music: one bouncy theme, one sneaky one, and the sneaky one in a hurry ----
const _ = 0;
const TUNE = {
  lounge: { spb: 0.268, swing: 0.14, chords: [[53, 57, 60, 64], [50, 57, 60, 65], [46, 58, 62, 65], [48, 58, 60, 64], [53, 57, 60, 65], [45, 55, 61, 64], [50, 57, 62, 65], [48, 58, 60, 64]],
    lead: [72, _, 69, 72, _, 77, _, 76, 74, _, _, 69, _, 74, 72, _, 70, _, 74, 77, _, 74, _, 70, 72, _, 67, _, 72, 74, 76, _, 77, _, 76, 77, _, 81, _, 79, 76, _, 73, _, 76, 79, _, _, 77, _, 74, _, 70, _, 74, _, 72, _, 76, _, 79, _, _, _] },
  tense: { spb: 0.33, swing: 0.1, chords: [[38, 53, 57, 62], [38, 53, 56, 62], [43, 55, 58, 62], [45, 55, 61, 64]],
    lead: [_, _, 74, _, _, 77, _, _, _, 76, _, 74, _, _, _, _, _, _, 74, _, _, 79, _, 77, _, 76, _, 73, _, _, _, _] },
};
TUNE.heat = { ...TUNE.tense, spb: 0.245 };
function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
  while (nextAt < ctx.currentTime + 0.3) { playStep(mood, step, nextAt); step++; nextAt += TUNE[mood].spb; }
}
export function playStep(name, s, at) {
  const m = TUNE[name]; const i = s % 8, bar = Math.floor(s / 8) % m.chords.length; const ch = m.chords[bar]; const t = at + (i % 2 ? m.swing * m.spb : 0); const pass = Math.floor(s / m.lead.length);
  const n = m.lead[s % m.lead.length];
  if (name === 'lounge') {
    if (i === 0 || i === 3 || i === 4) pizz(ch[0] - (i === 4 ? 5 : 0), t, 0.26);
    if (i === 2 || i === 6) ch.slice(1).forEach((c) => marimba(c, t, 0.055));
    if (pass % 4 === 3 && i === 5) ch.slice(1).forEach((c) => marimba(c + 12, t, 0.03));
    if (n) (pass % 2 ? whistle(n, t, m.spb * 1.7) : marimba(n, t, 0.12));
    if (i === 0 || i === 4) kick(t, 0.24); if (i === 2 || i === 6) clap(t, 0.035); shake(t, i % 2 ? 0.024 : 0.013);
  } else {
    const hot = name === 'heat';
    const b = [ch[0], _, _, ch[0] + 3, _, ch[0] + 6, ch[0] + 7, _][i]; if (b) pizz(b, t, hot ? 0.24 : 0.2);
    if (n && (hot || pass % 2)) marimba(n - (hot ? 0 : 12), t, 0.07);
    if (i % 4 === 2) tone(i === 2 ? 1500 : 1150, t, 0.03, { vol: 0.035 }); // a clock, watching
    if (hot) { if (i % 4 === 0) kick(t, 0.24); shake(t, i % 2 ? 0.03 : 0.014); }
  }
}
export function music(next) {
  if (mood === next) return;
  mood = next; clearInterval(loop); loop = null;
  if (mood) { step = 0; loop = setInterval(schedule, 90); }
}
