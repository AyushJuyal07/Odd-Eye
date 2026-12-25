// All sound is synthesised here: no audio files to download.
let ctx, master, noiseBuf, loop, mood = null, beat = 0, nextAt = 0;
let muted = localStorage.getItem('oddeye.muted') === '1';

export function unlock() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted; localStorage.setItem('oddeye.muted', muted ? '1' : '0');
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.05);
  return muted;
}
function tone(freq, at, len, { type = 'triangle', vol = 0.2, to, cut = 3000 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.setValueAtTime(freq, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + len);
  f.type = 'lowpass'; f.frequency.value = cut;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(f).connect(g).connect(master); o.start(at); o.stop(at + len + 0.05);
}
function hiss(at, len, { from = 1000, to = from, vol = 0.15, q = 1, type = 'bandpass' } = {}) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.03, len / 3)); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f).connect(g).connect(master); s.start(at, Math.random() * 0.5); s.stop(at + len + 0.05);
}
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const FX = {
  wipe: (t) => hiss(t, 0.42, { from: 400, to: 3200, vol: 0.22 }),
  thud: (t) => { tone(120, t, 0.35, { type: 'sine', vol: 0.6, to: 38 }); hiss(t, 0.08, { from: 500, vol: 0.25 }); },
  tap: (t) => tone(620, t, 0.07, { vol: 0.12, to: 380 }),
  pop: (t) => tone(300, t, 0.12, { vol: 0.16, to: 640 }),
  tick: (t) => { hiss(t, 0.03, { from: 3200, vol: 0.22, q: 6 }); tone(900, t, 0.03, { type: 'square', vol: 0.04 }); },
  turn: (t) => { tone(hz(69), t, 0.3, { vol: 0.16 }); tone(hz(76), t + 0.1, 0.45, { vol: 0.16 }); },
  gaze: (t) => { tone(hz(82), t, 0.16, { type: 'sine', vol: 0.09, to: hz(79) }); },
  flicker: (t) => [0, 0.09, 0.21, 0.27].forEach((d) => hiss(t + d, 0.05, { from: 2400, vol: 0.2, q: 3 })),
  sting: (t) => { [50, 56, 61, 65].forEach((n) => tone(hz(n), t, 1.7, { type: 'sawtooth', vol: 0.13, cut: 1700 })); FX.thud(t); },
  title: (t) => { [45, 52, 57, 60, 64].forEach((n) => tone(hz(n), t, 2.6, { type: 'sawtooth', vol: 0.1, cut: 1500 })); FX.thud(t); },
  win: (t) => [60, 64, 67, 71, 74].forEach((n, i) => tone(hz(n), t + i * 0.09, 0.8, { vol: 0.16 })),
  roll: (t) => { for (let i = 0; i < 40; i++) hiss(t + i * 0.085, 0.07, { from: 260 + i * 12, vol: 0.04 + i * 0.004, q: 1.5 }); },
  blink: (t) => hiss(t, 0.1, { from: 700, to: 300, vol: 0.12 }),
};
export function fx(name, delay = 0) { if (ctx && !muted) FX[name](ctx.currentTime + delay); }

// A small detective trio: walking bass, brushes, and an occasional vibraphone.
const WALK = [45, 48, 50, 51, 52, 51, 48, 43, 45, 52, 57, 55, 53, 52, 47, 44];
const VIBES = [69, 72, 76, 79, 81, 75];
function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
  const spb = mood === 'lounge' ? 0.5 : 0.72;
  while (nextAt < ctx.currentTime + 0.3) {
    const quiet = mood === 'tense';
    if (!quiet || beat % 2 === 0) tone(hz(WALK[beat % 16] - (quiet ? 5 : 0)), nextAt, spb * 0.95, { vol: quiet ? 0.12 : 0.2, cut: 700 });
    hiss(nextAt + (beat % 2 ? 0 : spb / 2), 0.09, { from: 5200, vol: quiet ? 0.018 : 0.035, type: 'highpass' });
    if (Math.random() < (quiet ? 0.07 : 0.2)) tone(hz(VIBES[Math.floor(Math.random() * 6)]), nextAt + spb * 0.66, 1.1, { type: 'sine', vol: 0.05 });
    beat++; nextAt += spb;
  }
}
export function music(next) {
  if (mood === next) return;
  mood = next; clearInterval(loop); loop = null;
  if (mood) { beat = 0; loop = setInterval(schedule, 90); }
}
