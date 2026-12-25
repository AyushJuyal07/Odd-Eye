import { C, roomById, roomSvg } from './rooms.js';
import { LOOKS, maskSvg, faceSvg, bigEye, lookAt, colorOf } from './masks.js';
import { playIntro, logo, crowdEl, watch } from './intro.js';
import { fx, babble, music, unlock, toggleMute, isMuted } from './audio.js';

// ---- tiny DOM helpers ----
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'html') el.innerHTML = v; // only ever our own SVG
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((k) => k != null && k !== false));
  return el;
}
const app = $('#app');
const buzz = (p) => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(p); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = (k, v) => (v === undefined ? localStorage.getItem('oddeye.' + k) : localStorage.setItem('oddeye.' + k, v));
let toastTimer;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200); }

// ---- connection ----
let ws, S = null, lan = null, deadline = 0, pending = null, retry = 0, leaving = false;
const seat = {
  get: () => { try { return JSON.parse(sessionStorage.getItem('oddeye.seat')); } catch { return null; } },
  set: (v) => (v ? sessionStorage.setItem('oddeye.seat', JSON.stringify(v)) : sessionStorage.removeItem('oddeye.seat')),
};
const send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
function connect(first) {
  pending = first; leaving = false;
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => { retry = 0; send(pending); };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.t === 'welcome') { lan = m.lan; seat.set({ code: m.code, key: m.key }); history.replaceState(null, '', '?table=' + m.code); }
    else if (m.t === 'error') { toast(m.text); if (m.gone) goHome(); }
    else if (m.t === 'kicked') { goHome(); toast('The host removed you from the table.'); }
    else if (m.t === 'move' || m.t === 'emote') onPeer?.(m);
    else if (m.t === 'state') { deadline = performance.now() + m.msLeft; const prev = S; S = m; render(prev); }
  };
  ws.onclose = (e) => {
    if (leaving) return;
    if (e.code === 4000) { S = null; seat.set(null); show('home', home()); toast('You opened this table in another tab.'); return; }
    const s = seat.get();
    if (s && retry++ < 12) { toast('Connection lost. Finding your seat again…'); setTimeout(() => connect({ t: 'join', ...s }), Math.min(4000, 400 * retry)); }
    else { goHome(); toast('Could not reach the table. Check your connection.'); }
  };
}
function goHome() { leaving = true; seat.set(null); S = null; ws?.close(); history.replaceState(null, '', location.pathname); show('home', home()); }

// ---- screen switching ----
let current = '', update = null, wiping = false, onPeer = null;
async function wipe(swap) {
  if (calm) return swap();
  // the screen blinks: two eyelids meet in the middle, then open on the next screen
  const w = $('#wipe'); fx('wipe'); wiping = true; w.classList.add('on');
  const lids = [...w.children];
  const run = (shut, duration, easing) => Promise.all(lids.map((b, i) => { const open = `translateY(${i ? 101 : -101}%)`; return b.animate(shut ? [{ transform: open }, { transform: 'none' }] : [{ transform: 'none' }, { transform: open }], { duration, easing, fill: 'both' }).finished; }));
  await run(true, 240, 'cubic-bezier(.5,0,.3,1)');
  wiping = false; swap(); await new Promise((r) => setTimeout(r, 70));
  await run(false, 420, 'cubic-bezier(.23,1,.32,1)');
  w.classList.remove('on');
}
function show(name, screen, big = true) {
  current = name;
  const swap = () => { if (current !== name) return; app.replaceChildren(screen.el); app.dataset.screen = name.split(':')[0]; update = screen.update || null; screen.start?.(); update?.(); scrollTo(0, 0); };
  if (big && app.childElementCount) { update = null; wipe(swap); } else swap();
}
const SCREENS = { lobby: () => lobby(), card: () => card(), look: () => play(), turn: () => play(), debate: () => play(), vote: () => vote(), reveal: () => reveal(), guess: () => guess(), compare: () => compare(), final: () => final() };
const TALK = ['look', 'turn', 'debate'];
function render(prev) {
  const r = S.round;
  const kind = TALK.includes(S.phase) ? 'play' : S.phase;
  const key = kind + ':' + (r?.n ?? 0);
  music(['lobby', 'final'].includes(S.phase) ? 'lounge' : ['reveal', 'guess'].includes(S.phase) ? null : ['debate', 'vote'].includes(S.phase) ? 'heat' : 'tense');
  if (key !== current) show(key, SCREENS[S.phase]()); else if (!wiping) update?.(prev);
  if (prev?.phase !== S.phase || prev?.round?.speaker !== r?.speaker) {
    if (S.phase === 'turn' && r.speaker === S.you) { fx('turn'); buzz(60); }
    if (S.phase === 'debate') fx(r.shifted ? 'flicker' : 'thud');
  }
  const n = r?.log.length ?? 0; const was = prev?.round?.n === r?.n ? prev?.round?.log.length ?? 0 : 0;
  if (n > was) { fx('pop'); r.log.slice(was).forEach((l) => l.id && (bubble(l.id, l.text), babble(who(l.id)?.look, l.text))); }
}

// ---- shared pieces ----
const who = (id) => S.players.find((p) => p.id === id);
const nameOf = (id) => (id === S.you ? 'You' : who(id)?.name ?? 'Someone who left');
const secs = () => Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
function timer() { return h('div.timer', { role: 'timer', 'aria-label': 'Time left' }, h('div.timer-eye', { html: bigEye() }), h('b.timer-num')); }
let lastTick = -1;
setInterval(() => {
  const t = $('.timer'); if (!t || !S) return;
  const n = secs(); const frac = S.msTotal ? Math.max(0, Math.min(1, (deadline - performance.now()) / S.msTotal)) : 1;
  t.style.setProperty('--open', (0.08 + frac * 0.92).toFixed(3));
  $('.timer-num', t).textContent = n; t.classList.toggle('low', n <= 5);
  if (n !== lastTick) { lastTick = n; if (n <= 5 && n > 0 && ['turn', 'debate', 'vote', 'guess'].includes(S.phase)) fx('tick'); }
}, 200);

function seatEl(p, { button, tag = 'div' } = {}) {
  const el = h((button ? 'button' : tag) + '.seat', button ? { type: 'button', onclick: button } : {}, h('div.seat-mask', { html: maskSvg(p.look) }), h('span.seat-name', {}, p.id === S.you ? [h('span.own', {}, p.name + ' '), '(you)'] : p.name));
  el.dataset.id = p.id; el.style.setProperty('--look', colorOf(p.look));
  $('.mask-svg', el).style.setProperty('--blink', (3 + Math.random() * 5).toFixed(1) + 's');
  return el;
}
function bubble(id, text, loud = false) {
  const s = $(`.table .seat[data-id="${id}"]`); if (!s) return;
  $$('.bubble').forEach((x) => x.remove()); // one voice at a time
  const b = h('div.bubble' + (loud ? '.loud' : ''), {}, text); s.append(b);
  // keep it on screen: slide the bubble in from the edge, and the tail back over the speaker
  const mid = centre(s)[0], half = b.offsetWidth / 2, edge = 8, width = document.documentElement.clientWidth;
  const dx = Math.max(edge + half - mid, Math.min(0, width - edge - half - mid));
  b.style.setProperty('--dx', dx + 'px'); b.style.setProperty('--tail', Math.max(14 - half, Math.min(half - 14, -dx)) + 'px');
  setTimeout(() => b.remove(), 5200);
}
const centre = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
function aimAll(root, targetOf) {
  for (const s of $$('.seat', root)) { const t = targetOf(s.dataset.id); const el = t && $(`.seat[data-id="${t}"]`, root); lookAt($('.mask-svg', s), ...(el ? centre(el) : [])); }
}
addEventListener('pointermove', (e) => { for (const el of $$('.follow .big-eye')) lookAt(el, e.clientX, e.clientY, 24); for (const c of $$('.crowd')) watch(c, e.clientX, e.clientY); }, { passive: true });

// ---- home: the crowd is the character picker. Everyone watches you, except one. ----
function home() {
  const code = new URLSearchParams(location.search).get('table')?.toUpperCase() || '';
  let look = LOOKS.includes(store('look')) ? store('look') : LOOKS[Math.floor(Math.random() * LOOKS.length)];
  const name = h('input', { id: 'name', maxLength: 14, autocomplete: 'nickname', placeholder: 'Your name', value: store('name') || '' });
  const codeIn = h('input.code-in', { id: 'code', maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'Code', value: code, 'aria-label': 'Table code' });
  const crowd = crowdEl((l) => choose(l, true));
  const choose = (l, tapped) => {
    look = l; store('look', l);
    for (const b of $$('button', crowd)) { const on = b.dataset.look === l; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; $('.tag', b)?.remove(); if (on) b.append(h('span.tag', {}, name.value.trim() || 'You')); }
    if (tapped) { unlock(); fx('hop'); babble(l, 'hello there'); hop($(`[data-look="${l}"]`, crowd)); }
  };
  crowd.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = $$('button', crowd).map((x) => x.dataset.look); const next = all[(all.indexOf(look) + d + all.length) % all.length]; choose(next, true); $(`[data-look="${next}"]`, crowd).focus(); });
  name.addEventListener('input', () => { $('.tag', crowd).textContent = name.value.trim() || 'You'; });
  const go = (msg) => {
    if (!name.value.trim()) { name.focus(); return toast('Enter your name first.'); }
    unlock(); store('name', name.value.trim()); store('look', look); connect({ ...msg, name: name.value.trim(), look });
  };
  const join = () => { if (codeIn.value.trim().length !== 4) { codeIn.focus(); return toast('Table codes have four letters.'); } go({ t: 'join', code: codeIn.value.trim() }); };
  codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') (code ? join() : go({ t: 'create' })); });
  const el = h('section.home', {}, h('i.rings'),
    h('div.home-title', {}, h('div.follow', { html: logo() }), h('p', {}, code ? `Your friends are waiting at table ${code}.` : 'Everyone sees the same room. Except one of you.')),
    crowd,
    h('div.dock', {}, h('div.dock-in', {}, h('div.field', {}, h('label', { htmlFor: 'name' }, 'Your name'), name),
      code ? h('button.btn.big', { type: 'button', onclick: join }, 'Take a seat') : h('button.btn.big', { type: 'button', onclick: () => go({ t: 'create' }) }, 'Start a table'),
      h('div.field', {}, h('label', { htmlFor: 'code' }, code ? 'Table code' : 'Got a code?'), h('div.or', {}, codeIn, code ? null : h('button.btn.alt', { type: 'button', onclick: join }, 'Join')))),
      h('div.home-links', {}, h('button.link', { type: 'button', onclick: howTo }, 'How to play'), h('button.link', { type: 'button', onclick: () => playIntro(document.body) }, 'Watch the opening'))));
  choose(look);
  return { el };
}
const hop = (el) => { if (!calm) $('.mask-svg', el)?.animate([{ transform: 'none' }, { transform: 'scale(1.1,.86)', offset: 0.18 }, { transform: 'translateY(-26%) scale(.94,1.08)', offset: 0.5 }, { transform: 'scale(1.08,.9)', offset: 0.8 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' }); };

function howTo() {
  const v = { clock: 'nine', painting: 'ship', window: 'moon', lamp: 'on', books: 'five', candles: 'one', chair: 'empty', plant: 'alive', rug: 'stripes' };
  const close = () => { d.close(); d.remove(); };
  const d = h('dialog.how', { onclick: (e) => { if (e.target === d) close(); }, onclose: () => d.remove() },
    h('div.how-in', {}, h('h2', {}, 'How to play'),
      h('div.how-pair', {}, h('figure', {}, h('div', { html: roomSvg('study', v) }), h('figcaption', {}, 'What everyone sees')), h('figure.odd', {}, h('div', { html: roomSvg('study', { ...v, clock: 'three', window: 'figure', chair: 'cat' }) }), h('figcaption', {}, 'What the odd eye sees'))),
      h('ol', {}, h('li', {}, h('b', {}, 'Study the room. '), 'One of you has three details wrong, and is not told.'), h('li', {}, h('b', {}, 'Say one thing you see. '), 'Too exact and you may expose yourself. Too vague and you look guilty.'), h('li', {}, h('b', {}, 'Think it might be you? '), 'Lie. Blend in.'), h('li', {}, h('b', {}, 'Vote. '), 'Catching the odd eye earns 1. Getting away with it earns 2, plus 1 for naming a detail you had wrong.')),
      h('p.note', {}, 'Later rounds bend the rules. Sometimes nobody is odd at all.'), h('button.btn', { type: 'button', onclick: close }, 'Got it')));
  document.body.append(d); d.showModal();
}

// ---- lobby ----
function lobby() {
  const table = h('div.table.lobby-table'); const side = h('div.lobby-side'); const foot = h('div.lobby-foot');
  const link = () => { const local = ['localhost', '127.0.0.1'].includes(location.hostname); return (local && lan ? lan : location.origin) + '/?table=' + S.code; };
  const copy = async () => { try { await navigator.clipboard.writeText(link()); toast('Invite link copied.'); } catch { prompt('Copy this link:', link()); } fx('tap'); };
  const el = h('section.lobby', {}, h('header', {}, h('h1.code', { 'aria-label': 'Table code ' + [...S.code].join(' ') }, [...S.code].map((c) => h('span', {}, c))), h('button.btn', { type: 'button', onclick: copy }, 'Copy invite link')), table, side, foot);
  const seg = (label, key, opts) => h('fieldset', {}, h('legend', {}, label), h('div.seg', {}, opts.map(([v, t]) => h('button', { type: 'button', disabled: S.hostId !== S.you, 'aria-pressed': String(S.settings[key] === v), onclick: () => { fx('tap'); send({ t: 'settings', settings: { [key]: v } }); } }, t))));
  return { el, update() {
    const host = S.hostId === S.you; const n = S.players.length;
    table.replaceChildren(...S.players.map((p) => { const s = seatEl(p); s.classList.toggle('off', !p.online); if (p.id === S.hostId) s.append(h('small', {}, 'Host')); else if (host) s.append(h('button.x', { type: 'button', 'aria-label': 'Remove ' + p.name, onclick: () => send({ t: 'kick', id: p.id }) }, '×')); return s; }),
      ...(n < 8 ? [h(host ? 'button.seat.empty' : 'div.seat.empty', host ? { type: 'button', onclick: () => { fx('pop'); send({ t: 'addBot' }); } } : {}, h('div.seat-mask', {}, host ? '+' : ''), h('span.seat-name', {}, host ? 'Add a bot' : 'Empty seat'))] : []));
    aimAll(table, (id) => S.players[(S.players.findIndex((p) => p.id === id) + 1) % n]?.id);
    side.replaceChildren(seg('Rounds', 'rounds', [[3, '3'], [5, '5'], [8, '8']]), seg('Pace', 'pace', [['quick', 'Quick'], ['normal', 'Normal'], ['relaxed', 'Relaxed']]), seg('Twist rounds', 'twists', [[true, 'On'], [false, 'Off']]));
    foot.replaceChildren(host ? h('button.btn.big', { type: 'button', disabled: n < 3, onclick: () => send({ t: 'start' }) }, n < 3 ? `Need ${3 - n} more` : 'Enter the first room') : h('p', {}, `Waiting for ${who(S.hostId)?.name ?? 'the host'} to begin.`),
      h('button.link', { type: 'button', onclick: howTo }, 'How to play'), h('button.link', { type: 'button', onclick: () => { leaving = true; send({ t: 'leave' }); goHome(); } }, 'Leave table'));
  } };
}

// ---- round title card ----
function card() {
  const r = S.round, room = roomById[r.room]; const [a, b, c] = room.colors;
  return { el: h('section.card', { style: `--a:${a};--b:${b};--c:${c}` }, h('i.rings'), h('div.card-peeps', {}, S.players.slice(0, 8).map((p) => h('div', { html: maskSvg(p.look) }))),
    h('div.card-in', {}, h('p.eyebrow', {}, `Round ${r.n} of ${r.total}`), h('h1', {}, room.name.split(' ').map((w, i) => h('span', { style: `--i:${i}` }, w))), h('p.line', {}, room.line))), start: () => fx('title', 0.2) };
}

// ---- the room: walk about, look, talk, argue ----
const REACT = ['Hmm…', 'Liar!', 'Same!', 'Wait, what?', 'Ha!'];
const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const BACK = 560, FRONT = 782; // how deep the floor goes, in room units (1200 x 800)
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const reachY = (y) => 130 + ((y - BACK) / (FRONT - BACK)) * 500; // at the back wall you look up, at the front you look at the floor
const noise = (s) => { let n = 7; for (const c of s) n = (n * 31 + c.charCodeAt(0)) >>> 0; return (n % 1000) / 1000; };

function play() {
  const r0 = S.round; const room = roomById[r0.room];
  const art = h('div.art'); const table = h('div.table.walkers'); const hint = h('button.hint', { type: 'button', hidden: true, onclick: () => use() });
  const pic = h('div.pic', {}, art, table, hint); const log = h('div.log', { 'aria-live': 'polite' }); const act = h('div.act'); const focus = h('div.focus');
  const title = h('h2.prompt'); const sub = h('p.sub');
  const react = h('div.react', { 'aria-label': 'Quick reactions' }, REACT.map((t, n) => h('button', { type: 'button', onclick: () => shout(n) }, t)));
  const el = h('section.play', {}, h('header.bar', {}, h('div', {}, title, sub), timer()), h('div.room', {}, pic), h('aside.talk', {}, focus, log, react, act));
  let drawn = null, mode = '', picked = null, seenLog = 0, focused = '', near = null, lastShout = 0;

  const canTalk = () => S.round.playing && (S.phase === 'debate' || (S.phase === 'turn' && S.round.speaker === S.you));
  const say = (m) => { send({ t: 'say', ...m }); picked = null; mode = ''; drawAct(); };
  function choose(k) { picked = k; fx('tap'); $$('.obj', art).forEach((o) => o.classList.toggle('hot', o.dataset.k === k)); mode = ''; drawAct(); }
  function shout(n) { if (performance.now() - lastShout < 900) return; lastShout = performance.now(); send({ t: 'emote', n }); shoutBy(S.you, n); }
  function shoutBy(id, n) { const p = who(id); if (!REACT[n] || !p) return; bubble(id, REACT[n], true); babble(p.look, REACT[n]); hop($(`.seat[data-id="${id}"]`, table)); }

  // ---- walking ----
  const W = new Map(); // player id -> { x, y, tx, ty, el }
  const held = new Set(); let goal = null, last = 0, sent = 0, sentAt = '', aimed = 0, stepped = 0;
  const me = () => W.get(S.you);
  function use() {
    if (!near) return;
    if (S.phase === 'look') { const b = $(`.notes [data-k="${near}"]`, focus); if (b) { b.click(); showHint(); } } else if (canTalk()) choose(near);
  }
  function showHint() {
    hint.hidden = !near; if (!near) return;
    const d = room.details[near]; const noted = S.phase === 'look' && $(`.notes [data-k="${near}"]`, focus)?.getAttribute('aria-pressed') === 'true';
    hint.replaceChildren(...(S.phase === 'look' || canTalk() ? [h('kbd', {}, noted ? '✓' : 'E')] : []), d.label);
    hint.style.left = clamp((d.at[0] / 1200) * 100, 9, 91) + '%'; hint.style.top = clamp(((d.at[1] - d.at[2]) / 800) * 100, 9, 90) + '%';
  }
  function setNear(k) {
    if (k === near) return; near = k; $$('.obj', art).forEach((o) => o.classList.toggle('near', o.dataset.k === k)); if (k) fx('near'); showHint();
  }
  const typing = (e) => e.target.closest?.('input, dialog') || $('dialog[open]');
  const down = (e) => {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (KEYS[e.code]) { held.add(e.code); goal = null; e.preventDefault(); }
    else if (e.code === 'KeyE' && !e.repeat) use();
    else if (e.code === 'Space' && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat) { fx('hop'); hop(me()?.el); } }
  };
  const up = (e) => held.delete(e.code); const drop = () => held.clear();
  function frame(now) {
    if (!el.isConnected) { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', drop); onPeer = null; return; }
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; const kx = pic.clientWidth / 1200, ky = pic.clientHeight / 800;
    for (const [id, w] of W) {
      const p = who(id); if (!p) continue;
      let dx = 0, dy = 0;
      if (id === S.you) {
        for (const k of held) { dx += KEYS[k][0]; dy += KEYS[k][1]; }
        if (goal && !dx && !dy) { dx = goal[0] - w.x; dy = goal[1] - w.y; if (Math.hypot(dx, dy) < 9) { goal = null; dx = dy = 0; } }
        const l = Math.hypot(dx, dy); if (l) { dx /= l; dy /= l; }
        w.vx += (dx * 430 - w.vx) * Math.min(1, dt * 14); w.vy += (dy * 300 - w.vy) * Math.min(1, dt * 14);
        w.x = clamp(w.x + w.vx * dt, 50, 1150); w.y = clamp(w.y + w.vy * dt, BACK, FRONT);
      } else {
        if (p.bot && S.phase !== 'look') { const t = Math.floor(Date.now() / 3800 + noise(id) * 9); if (noise(id + t) < 0.5) { w.tx = 80 + noise('x' + id + t) * 1040; w.ty = 640 + noise('y' + id + t) * 140; } }
        dx = w.tx - w.x; dy = w.ty - w.y; const l = Math.hypot(dx, dy); const go = Math.min(l, (p.bot ? 230 : 560) * dt);
        w.vx = l > 3 ? dx : 0; w.vy = l > 3 ? dy : 0; if (l > 3) { w.x += (dx / l) * go; w.y += (dy / l) * go; }
      }
      const moving = Math.hypot(w.vx, w.vy) > 24;
      w.el.classList.toggle('walking', moving); w.el.style.setProperty('--lean', moving ? clamp(w.vx / 40, -9, 9).toFixed(1) + 'deg' : '0deg');
      w.el.style.transform = `translate(${(w.x * kx).toFixed(1)}px, ${(w.y * ky).toFixed(1)}px) scale(${(0.82 + ((w.y - BACK) / (FRONT - BACK)) * 0.26).toFixed(3)})`; w.el.style.zIndex = Math.round(w.y);
      if (id === S.you) {
        if (moving && now - stepped > 210) { stepped = now; fx('step'); }
        const at = `${Math.round(w.x)},${Math.round(w.y)}`; if (at !== sentAt && now - sent > 140) { sent = now; sentAt = at; send({ t: 'move', x: w.x, y: w.y }); }
        let best = null, far = 150;
        if (S.round.view && S.round.playing) for (const [k, d] of Object.entries(room.details)) { const q = Math.hypot(d.at[0] - w.x, (d.at[1] - reachY(w.y)) * 0.8); if (q < far) { far = q; best = k; } }
        setNear(best);
      }
    }
    if (now - aimed > 220) { aimed = now; aim(); }
  }
  function aim() {
    const g = S.round.gaze; const b = pic.getBoundingClientRect();
    for (const [id, w] of W) {
      const svg = $('.mask-svg', w.el); const t = g[id] || (S.round.speaker !== id && S.round.speaker); const to = t && W.get(t)?.el;
      if (id === S.you && near && !g[id]) { const d = room.details[near]; lookAt(svg, b.left + (d.at[0] / 1200) * b.width, b.top + (d.at[1] / 800) * b.height); } else lookAt(svg, ...(to ? centre($('.seat-mask', to)) : []));
    }
  }
  pic.addEventListener('click', (e) => {
    if (e.target.closest('button') || !S.round.playing) return;
    const b = pic.getBoundingClientRect(); const x = ((e.clientX - b.left) / b.width) * 1200, y = ((e.clientY - b.top) / b.height) * 800; const k = e.target.closest('.obj')?.dataset.k;
    if (k) { const d = room.details[k]; goal = [clamp(d.at[0], 60, 1140), clamp(BACK + ((d.at[1] - 130) / 500) * (FRONT - BACK), BACK, FRONT)]; if (canTalk()) choose(k); } else goal = [clamp(x, 60, 1140), clamp(y, BACK, FRONT)];
  });

  // the side panel: things to check while studying, then who is thinking
  function drawFocus() {
    const r = S.round; const sp = S.phase === 'turn' && r.speaker !== S.you && who(r.speaker);
    const want = S.phase === 'look' && r.playing ? 'look' : sp ? sp.id : '';
    log.hidden = react.hidden = want === 'look';
    if (want === focused) return;
    focused = want; focus.className = 'focus' + (want === 'look' ? ' study' : sp ? ' typing' : '');
    if (want === 'look') {
      focus.replaceChildren(h('h3', {}, 'Walk around and check'), h('div.notes', {}, Object.entries(room.details).map(([k, d]) => {
        const b = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { fx('tap'); b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); if (near === k) showHint(); } }, d.label); b.dataset.k = k; return b;
      })));
    } else if (sp) focus.replaceChildren(h('i', { html: faceSvg(sp.look) }), h('span.dots', { 'aria-label': `${sp.name} is thinking` }, h('i'), h('i'), h('i')));
    else focus.replaceChildren();
    showHint();
  }

  function drawAct() {
    const r = S.round; const mine = S.phase === 'turn' && r.speaker === S.you;
    const want = !r.playing ? 'sit' : S.phase === 'look' ? 'look' : canTalk() ? (picked ? 'pick:' + picked : 'talk:' + S.phase) : 'wait';
    if (want !== mode) {
      mode = want;
      if (!picked) $$('.obj.hot', art).forEach((o) => o.classList.remove('hot'));
      if (want === 'sit') act.replaceChildren(h('p', {}, 'You joined mid-round. You are in from the next room.'));
      else if (want === 'look') act.replaceChildren(h('p', {}, h('b.keys', {}, 'WASD'), h('b.touch', {}, 'Tap the floor'), ' to walk. Three of these are wrong for one of you, and nobody is told who.'));
      else if (want === 'wait') act.replaceChildren(h('p', {}, 'Listen. Does it match your room? Tap someone to stare at them.'));
      else if (picked) {
        const d = room.details[picked];
        act.replaceChildren(h('p', {}, h('b', {}, d.label), ': the truth, a lie, or a dodge?'), h('div.lines', {}, Object.entries(d.opts).map(([v, t]) => h('button', { type: 'button', onclick: () => say({ key: picked, val: v }) }, t)), h('button.vague', { type: 'button', onclick: () => say({ key: picked }) }, 'Stay vague about it')), h('button.link', { type: 'button', onclick: () => { picked = null; mode = ''; drawAct(); } }, 'Back'));
      } else {
        const input = h('input', { maxLength: 120, placeholder: 'Say anything', 'aria-label': 'Say something' });
        const form = h('form', { onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (t) { input.value = ''; input.blur(); say({ text: t }); } } }, input, h('button.btn.line', {}, 'Say'));
        act.replaceChildren(h('p', {}, mine ? (r.dark ? 'It is dark. Say something you remember.' : 'Walk up to something, or pick one:') : 'Argue it out. Tap someone to stare at them.'),
          h('div.chips', {}, Object.entries(room.details).map(([k, d]) => h('button', { type: 'button', onclick: () => choose(k) }, d.label))), form,
          mine ? h('button.link', { type: 'button', onclick: () => send({ t: 'done' }) }, 'I said it out loud') : h('button.btn.call', { type: 'button', onclick: () => { fx('tap'); send({ t: 'callVote' }); } }, 'Call the vote'));
      }
    }
    const call = $('.call', act);
    if (call) { const n = r.ready.length; call.disabled = r.ready.includes(S.you); call.textContent = call.disabled ? `Waiting for others (${n} ready)` : n ? `Call the vote (${n} ready)` : 'Call the vote'; }
  }

  return { el, start() {
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', drop); requestAnimationFrame(frame);
    onPeer = (m) => { if (m.t === 'emote') return shoutBy(m.id, m.n); const w = W.get(m.id); if (w) { w.tx = m.x; w.ty = clamp(m.y, BACK, FRONT); } };
  }, update() {
    const r = S.round;
    const sig = r.dark ? 'dark' : JSON.stringify(r.view);
    if (sig !== drawn) {
      const changed = drawn !== null;
      const paint = () => { pic.classList.toggle('asleep', !!r.dark); near = null; hint.hidden = true; art.innerHTML = r.dark ? '<div class="darkroom"><p>The lights are out. Trust your memory.</p></div>' : r.view ? roomSvg(r.room, r.view, '', true) : '<div class="darkroom"><p>You are outside the door this round.</p></div>'; };
      if (changed && !calm) { art.classList.add('flick'); fx('flicker'); setTimeout(paint, 260); setTimeout(() => art.classList.remove('flick'), 700); } else paint();
      drawn = sig;
    }
    const sp = r.speaker && who(r.speaker);
    title.textContent = S.phase === 'look' ? 'Study the room' : S.phase === 'debate' ? 'Who sees it wrong?' : r.speaker === S.you ? 'Your turn. Say one thing you see' : `${sp?.name ?? 'Someone'} is speaking`;
    sub.textContent = S.phase === 'turn' && r.upNext ? (r.upNext === S.you ? 'You are next.' : `Next: ${nameOf(r.upNext)}`) : S.phase === 'debate' && r.shifted ? 'Something in the room just changed for everyone.' : room.name;
    el.classList.toggle('mine', canTalk());
    if (table.dataset.ids !== r.ids.join()) {
      table.dataset.ids = r.ids.join(); const n = r.ids.length;
      for (const [id, w] of W) if (!r.ids.includes(id)) { w.el.remove(); W.delete(id); }
      r.ids.forEach((id, i) => {
        const p = who(id); if (!p || W.has(id)) return;
        const s = seatEl(p, { button: () => { if (id === S.you) { fx('hop'); return hop(s); } if (!S.round.playing || S.phase === 'look') return; fx('gaze'); send({ t: 'gaze', id: S.round.gaze[S.you] === id ? null : id }); } });
        const x = ((i + 1) * 1200) / (n + 1), y = 776 - (i % 2) * 34; s.classList.toggle('you', id === S.you); table.append(s); W.set(id, { x, y, tx: x, ty: y, vx: 0, vy: 0, el: s });
      });
    }
    for (const [id, w] of W) {
      const s = w.el; const stares = Object.values(r.gaze).filter((x) => x === id).length;
      s.classList.toggle('speaking', id === r.speaker); s.classList.toggle('off', !who(id)?.online); s.classList.toggle('mark', r.gaze[S.you] === id);
      let c = $('.stares', s); if (stares && !c) s.append(c = h('small.stares')); if (c) { if (stares) c.textContent = `${stares} staring`; else c.remove(); }
    }
    for (; seenLog < r.log.length; seenLog++) {
      const l = r.log[seenLog]; const p = l.id && who(l.id); const own = l.id === S.you;
      const m = h(l.id ? 'div.msg' + (own ? '.own' : '') : 'p.event', {}, l.id ? [p && !own ? h('i', { html: faceSvg(p.look) }) : null, h('span', {}, own ? null : h('b', {}, nameOf(l.id)), l.text)] : l.text);
      if (p) m.style.setProperty('--look', colorOf(p.look)); log.append(m);
    }
    if (!r.log.length && !log.childElementCount) log.append(h('p.hush', {}, 'Nobody has said anything yet.')); else if (r.log.length) $('.hush', log)?.remove();
    log.scrollTop = log.scrollHeight;
    if (S.phase !== 'debate' && r.speaker !== S.you) picked = null;
    drawFocus(); drawAct(); showHint();
  } };
}

// ---- vote ----
function vote() {
  const r0 = S.round; const grid = h('div.ballot');
  const status = h('p.sub');
  const pick = (id) => { fx('thud'); send({ t: 'vote', id }); };
  const el = h('section.vote', {}, h('header.bar', {}, h('div', {}, h('h2.prompt', {}, r0.playing ? 'Who is the odd eye?' : 'The table is voting'), status), timer()), grid);
  grid.append(...r0.ids.map(who).filter(Boolean).filter((p) => p.id !== S.you).map((p) => { const s = seatEl(p, { button: r0.playing ? () => pick(p.id) : null }); const said = r0.log.filter((l) => l.id === p.id).slice(0, 2); s.append(h('span.said', {}, said.length ? `“${said.map((l) => l.text).join(' ')}”` : 'Said nothing in writing.')); return s; }),
    h('button.seat.nobody', { type: 'button', onclick: () => pick('nobody'), disabled: !r0.playing }, h('div.seat-mask', { html: bigEye() }), h('span.seat-name', {}, 'Nobody'), h('span.said', {}, 'We all see the same room.')));
  grid.lastChild.dataset.id = 'nobody';
  return { el, start: () => fx('sting'), update() {
    const r = S.round; status.textContent = `${r.voted.length} of ${r.ids.length} have voted.` + (r.myVote ? ' You can still change yours.' : '');
    $$('.seat', grid).forEach((s) => { s.classList.toggle('mark', s.dataset.id === r.myVote); s.classList.toggle('cast', r.voted.includes(s.dataset.id)); });
  } };
}

// ---- reveal: eyes close one by one until the odd one is left ----
const outcome = () => {
  const v = S.reveal; const names = v.odds.map(nameOf).join(' and ');
  if (!v.odds.length) return v.accused === 'nobody' ? ['Nobody was odd', 'And you knew it.'] : ['Nobody was odd', 'You all saw the same room, and still turned on each other.'];
  const was = v.odds.length > 1 || v.odds[0] === S.you ? 'were' : 'was';
  if (v.odds.includes(v.accused)) return [`${names} ${was} the odd eye${v.odds.length > 1 ? 's' : ''}`, 'Caught.'];
  return [`${names} ${was} the odd eye${v.odds.length > 1 ? 's' : ''}`, v.accused === 'nobody' ? 'The table said nobody.' : v.accused ? `The table blamed ${v.accused === S.you ? 'you' : nameOf(v.accused)}.` : 'The vote was split.'];
};
function reveal() {
  const r = S.round, v = S.reveal; const line = h('h2.verdict', {}, 'The votes are in'); const sub = h('p.verdict-sub', {}, 'Watch the eyes.');
  const table = h('div.table.line-up', {}, r.ids.map(who).filter(Boolean).map((p) => seatEl(p)));
  const el = h('section.reveal', {}, h('div.spot'), line, table, sub);
  const el$ = (id) => $(`.seat[data-id="${id}"]`, table);
  return { el, async start() {
    const wait = (ms) => new Promise((ok) => setTimeout(ok, calm ? ms / 2 : ms)); const alive = () => el.isConnected;
    await wait(500); aimAll(table, (id) => (v.votes[id] === 'nobody' ? null : v.votes[id])); fx('gaze');
    for (const id of r.ids) { const n = Object.values(v.votes).filter((x) => x === id).length; if (n) el$(id)?.append(h('small.stares', {}, `${n} vote${n > 1 ? 's' : ''}`)); }
    await wait(2300); if (!alive()) return;
    line.textContent = 'The odd eye is…'; sub.textContent = ''; fx('roll'); el.classList.add('dim');
    $$('.mask-svg', table).forEach((e) => lookAt(e));
    const clean = [...r.ids].filter((id) => !v.odds.includes(id)).sort(() => Math.random() - 0.5); const step = 2900 / Math.max(1, clean.length);
    for (const id of clean) { await wait(step); if (!alive()) return; el$(id)?.classList.add('closed'); fx('blink'); }
    await wait(500); if (!alive()) return;
    for (const id of v.odds) { const s = el$(id); if (s) { $('.seat-mask', s).innerHTML = maskSvg(who(id).look, true); s.classList.add('is-odd'); } }
    el.classList.add('done'); fx('sting'); const [a, b] = outcome(); line.textContent = a; sub.textContent = b;
    if (v.odds.includes(S.you)) buzz([80, 60, 160]);
  } };
}

// ---- the odd one names a detail ----
function guess() {
  const v = S.reveal, me = v.odds.includes(S.you), room = roomById[S.round.room]; const body = h('div.guess-body');
  const el = h('section.guess', {}, h('header.bar', {}, h('div', {}, h('h2.prompt', {}, me ? 'It was you. Which detail was wrong?' : `${v.odds.map(nameOf).join(' and ')} can still earn a point`), h('p.sub', {}, me ? 'Three things in your room were wrong. Name one of them for a bonus point.' : 'They have to name one detail that was wrong in their room.')), timer()), body);
  if (me) body.append(h('div.guess-room', { html: roomSvg(S.round.room, S.round.view) }), h('div.chips.large', {}, Object.entries(room.details).map(([k, d]) => h('button', { type: 'button', onclick: (e) => { fx('thud'); send({ t: 'guess', key: k }); $$('.chips button', body).forEach((b) => { b.disabled = true; }); e.currentTarget.classList.add('sel'); } }, d.label))));
  else body.append(h('div.guess-mask', {}, v.odds.map(who).filter(Boolean).map((p) => h('div', { html: maskSvg(p.look, true) }))));
  if (me) $$('.obj', body).forEach((o) => o.addEventListener('click', () => $$('.chips button', body)[Object.keys(room.details).indexOf(o.dataset.k)]?.click()));
  return { el, start: () => music('tense') };
}

// ---- both rooms side by side ----
const ring = (room, keys, hit) => keys.map((k, i) => { const [x, y, r] = room.details[k].at; return `<circle class="ring${hit.includes(k) ? ' hit' : ''}" style="--i:${i}" cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${C.bone}" stroke-width="9" pathLength="100"/>`; }).join('');
function board() {
  return h('ol.board', {}, [...S.players].sort((a, b) => b.score - a.score).map((p) => { const got = S.reveal?.points[p.id] || []; const n = got.reduce((s, g) => s + g.n, 0); return h('li' + (p.id === S.you ? '.me' : ''), {}, h('i', { html: faceSvg(p.look, S.reveal?.odds.includes(p.id)) }), h('span', {}, h('b', {}, p.name), h('small', {}, got.map((g) => g.why).join(' · '))), n ? h('em', {}, '+' + n) : null, h('strong', {}, p.score)); }));
}
function compare() {
  const r = S.round, v = S.reveal, room = roomById[r.room]; const hit = Object.values(v.guesses).filter((k) => v.diffs.includes(k)); const [title, sub] = outcome();
  const label = (k) => { const d = room.details[k]; return h('li' + (hit.includes(k) ? '.hit' : ''), {}, h('b', {}, d.label), h('span', {}, d.opts[v.truth[k]]), h('span', {}, d.opts[v.wrong[k]])); };
  const foot = h('div.compare-foot');
  const el = h('section.compare', {}, h('header.bar', {}, h('div', {}, h('h2.prompt', {}, title), h('p.sub', {}, sub)), timer()),
    v.odds.length ? h('div.pair', {}, h('figure', {}, h('div', { html: roomSvg(r.room, v.truth, ring(room, v.diffs, hit)) }), h('figcaption', {}, 'What everyone saw')), h('figure.odd', {}, h('div', { html: roomSvg(r.room, v.wrong, ring(room, v.diffs, hit)) }), h('figcaption', {}, `What ${v.odds.map((x) => (x === S.you ? 'you' : nameOf(x))).join(' and ')} saw`)))
      : h('div.pair.one', {}, h('figure', {}, h('div', { html: roomSvg(r.room, v.truth) }), h('figcaption', {}, 'What every single one of you saw'))),
    h('div.after', {}, v.diffs.length ? h('ul.diffs', {}, v.diffs.map(label)) : null, board()), foot);
  return { el, start: () => fx(v.points[S.you]?.length ? 'win' : 'thud', 0.3), update() { const last = r.n >= r.total; foot.replaceChildren(S.hostId === S.you ? h('button.btn.big', { type: 'button', onclick: () => send({ t: 'next' }) }, last ? 'See who won' : 'Next room') : h('p', {}, `${who(S.hostId)?.name ?? 'The host'} opens the next door.`)); } };
}

// ---- final ----
function final() {
  const ps = [...S.players].sort((a, b) => b.score - a.score); const top = ps.filter((p) => p.score === ps[0]?.score); const foot = h('div.compare-foot');
  const best = (k) => { const m = Math.max(...ps.map((p) => p.stats?.[k] || 0)); const w = ps.filter((p) => (p.stats?.[k] || 0) === m); return m > 0 && w.length === 1 ? w[0] : null; };
  const awards = [['escaped', 'Best liar', 'got away with it most'], ['caught', 'Sharpest eye', 'voted right most'], ['watched', 'Most stared at', 'looks guilty even when honest']].map(([k, t, d]) => { const p = best(k); return p && h('li', {}, h('i', { html: faceSvg(p.look) }), h('span', {}, h('b', {}, `${t}: ${p.name}`), h('small', {}, d))); });
  const won = ps.length >= 3; const rnd = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
  const scraps = won && !calm ? h('div.scraps', { 'aria-hidden': 'true' }, Array.from({ length: 46 }, (_, i) => h('i', { style: `--x:${rnd(0, 100)}vw;--s:${rnd(10, 26)}px;--d:${rnd(0, 2.6)}s;--t:${rnd(3.2, 6)}s;--r:${rnd(-720, 720)}deg;--sway:${rnd(-90, 90)}px;background:var(--${['pink', 'sky', 'paper', 'lime', 'grape'][i % 5]})` }))) : null;
  const crown = '<svg class="crown" viewBox="0 0 100 60" aria-hidden="true"><path d="M6 56 0 12l24 18L49 0l26 29 25-19-7 47z" fill="#fffdfa" stroke="#2a1458" stroke-width="6" stroke-linejoin="round"/><circle cx="50" cy="40" r="6" fill="#ff5d8f"/></svg>';
  const el = h('section.final' + (won ? '.won' : ''), {}, won ? h('div.spot') : null, scraps, h('div.win-mask', {}, top.slice(0, 3).map((p) => h('div', { html: (won ? crown : '') + maskSvg(p.look) }))), h('h1', {}, ps.length < 3 ? 'The table broke up' : top.length > 1 ? `${top.map((p) => p.name).join(' and ')} tie` : `${top[0].name} wins`), h('div.after', {}, board(), awards.some(Boolean) ? h('ul.awards', {}, awards) : null), foot);
  return { el, start: () => fx('win', 0.4), update() { foot.replaceChildren(...(S.hostId === S.you ? [h('button.btn.big', { type: 'button', disabled: S.players.length < 3, onclick: () => send({ t: 'start' }) }, 'Play again'), h('button.link', { type: 'button', onclick: () => send({ t: 'lobby' }) }, 'Back to the table')] : [h('p', {}, `Waiting for ${who(S.hostId)?.name ?? 'the host'}.`)])); } };
}

// ---- boot ----
const mute = $('#mute');
const drawMute = () => { mute.textContent = isMuted() ? 'Sound off' : 'Sound on'; mute.setAttribute('aria-pressed', String(!isMuted())); };
mute.onclick = () => { unlock(); toggleMute(); drawMute(); }; drawMute();
addEventListener('pointerdown', unlock, { once: true });

const seated = seat.get(); const invited = new URLSearchParams(location.search).get('table');
if (seated && (!invited || invited.toUpperCase() === seated.code)) connect({ t: 'join', ...seated });
else {
  await document.fonts.ready;
  show('home', home(), false);
  await playIntro(document.body, { full: !store('seen') });
  store('seen', '1'); music('lounge');
}
