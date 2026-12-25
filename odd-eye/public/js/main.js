import { C, roomById, roomSvg } from './rooms.js';
import { LOOKS, maskSvg, faceSvg, bigEye, lookAt, colorOf } from './masks.js';
import { playIntro, logo, crowdEl, watch } from './intro.js';
import { ready, pictures } from './shots.js';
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
      h('ol', {}, h('li', {}, h('b', {}, 'Explore the room. '), 'Walk around and remember what you see. One of you has three details wrong, and is not told.'), h('li', {}, h('b', {}, 'Say one thing you see. '), 'Too exact and you may expose yourself. Too vague and you look guilty.'), h('li', {}, h('b', {}, 'Think it might be you? '), 'Lie. Blend in.'), h('li', {}, h('b', {}, 'Vote. '), 'Catching the odd eye earns 1. Getting away with it earns 2, plus 1 for naming a detail you had wrong.')),
      h('p.note', {}, 'Later rounds bend the rules. Sometimes nobody is odd at all.'), h('button.btn', { type: 'button', onclick: close }, 'Got it')));
  document.body.append(d); d.showModal();
  const frames = $$('figure > div', d); [v, { ...v, clock: 'three', window: 'figure', painting: 'eye', lamp: 'off' }].reduce((p, x, i) => p.then(async () => { const a = await pictures('study', x, ['*'], 720, 420); if (a) frames[i].replaceChildren(h('img', { src: a['*'], alt: '' })); }), Promise.resolve());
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
const TOUCH = matchMedia('(hover: none)').matches;
const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const noise = (s) => { let n = 7; for (const c of s) n = (n * 31 + c.charCodeAt(0)) >>> 0; n ^= n >>> 13; n = Math.imul(n, 1540483477) >>> 0; return (n % 10007) / 10007; };

function play() {
  const r0 = S.round; const room = roomById[r0.room];
  const flat = h('div.flat', { hidden: true }); const tags = h('div.table.tags'); const hint = h('button.hint', { type: 'button', hidden: true, onclick: () => use() }); const note = h('p.dark-note', { hidden: true });
  const pic = h('div.pic', {}, flat, tags, hint, note); const log = h('div.log', { 'aria-live': 'polite' }); const act = h('div.act'); const focus = h('div.focus');
  const title = h('h2.prompt'); const sub = h('p.sub');
  const react = h('div.react', { 'aria-label': 'Quick reactions' }, REACT.map((t, n) => h('button', { type: 'button', onclick: () => shout(n) }, t)));
  const el = h('section.play', {}, h('header.bar', {}, h('div', {}, title, sub), timer()), h('div.room', {}, pic), h('aside.talk', {}, focus, log, react, act));
  let world = null, live = false, drawn = null, mode = '', picked = null, seenLog = 0, focused = '', near = null, lastShout = 0, last = 0, sent = 0, sentAt = '', stepped = 0;
  const people = new Map(); // player id -> the name tag above their head

  const canTalk = () => S.round.playing && (S.phase === 'debate' || (S.phase === 'turn' && S.round.speaker === S.you));
  const say = (m) => { send({ t: 'say', ...m }); picked = null; mode = ''; drawAct(); };
  function choose(k) { picked = k; fx('tap'); $$('.obj', flat).forEach((o) => o.classList.toggle('hot', o.dataset.k === k)); mode = ''; drawAct(); }
  function jump(id) { if (world) world.hop(id); else hop(people.get(id)); }
  function shout(n) { if (performance.now() - lastShout < 900) return; lastShout = performance.now(); send({ t: 'emote', n }); shoutBy(S.you, n); }
  function shoutBy(id, n) { const p = who(id); if (!REACT[n] || !p) return; bubble(id, REACT[n], true); babble(p.look, REACT[n]); jump(id); }
  function stare(id) { if (id === S.you) { fx('hop'); return jump(id); } if (!S.round.playing || S.phase === 'look') return; fx('gaze'); send({ t: 'gaze', id: S.round.gaze[S.you] === id ? null : id }); }

  function use() {
    if (!near) return;
    if (S.phase === 'look') { const b = $(`.notes [data-k="${near}"]`, focus); if (b) b.click(); } else if (canTalk()) choose(near);
  }
  function showHint() {
    hint.hidden = !near; if (!near) return;
    const noted = S.phase === 'look' && $(`.notes [data-k="${near}"]`, focus)?.getAttribute('aria-pressed') === 'true';
    hint.replaceChildren(...(S.phase === 'look' || canTalk() ? [h('kbd', {}, noted ? '✓' : TOUCH ? 'Tap' : 'E')] : []), room.details[near].label);
  }
  const typing = (e) => e.target.closest?.('input, dialog') || $('dialog[open]');
  const down = (e) => {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (KEYS[e.code]) { world?.held.add(KEYS[e.code]); e.preventDefault(); }
    else if (e.code === 'KeyE' && !e.repeat) use();
    else if (e.code === 'Space' && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat) { fx('hop'); jump(S.you); } }
  };
  const up = (e) => KEYS[e.code] && world?.held.delete(KEYS[e.code]); const drop = () => world?.held.clear();

  // Bots stroll from thing to thing. Everyone works out the same stroll from the clock, so nothing needs sending.
  function wander(id) {
    const p = who(id); if (!p?.bot || !world.kit) return null; const spots = Object.values(world.kit.objs); const slot = Math.floor(Date.now() / 5200 + noise(id) * 7); const o = spots[Math.floor(noise(id + slot) * spots.length)].at;
    const l = Math.hypot(o.x, o.z) || 1; const back = Math.min(1.5, l); return [o.x - (o.x / l) * back + noise('x' + id) * 1.4 - 0.7, o.z - (o.z / l) * back + noise('z' + id) * 1.4 - 0.7];
  }
  const info = { gaze: (id) => S.round.gaze[id] || (S.round.speaker !== id && S.round.speaker) || null, wander, bot: (id) => who(id)?.bot, get speaker() { return S.round.speaker; } };
  function place(node, x, y) { node.style.transform = `translate(${(x * pic.clientWidth).toFixed(1)}px, ${(y * pic.clientHeight).toFixed(1)}px)`; }
  function frame(now) {
    if (!el.isConnected) { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', drop); onPeer = null; world?.stop(); world = null; return; }
    requestAnimationFrame(frame); if (!world) return;
    world.step(Math.min(0.05, (now - last) / 1000 || 0), info); last = now;
    for (const [id, tag] of people) {
      const p = world.people.get(id); if (!p) continue; const at = p.c.root.position.clone(); at.y += 1.32 + p.c.body.position.y; const q = world.screen(at);
      const loud = id === S.round.speaker || $('.bubble', tag); const side = !q.on && loud; tag.classList.toggle('side', !!side); tag.style.visibility = q.on || side ? '' : 'hidden';
      if (side) { const behind = q.x < 0 || q.x > 1 ? q.x > 1 : q.x < 0.5; place(tag, behind ? 0.9 : 0.1, 0.5); } else place(tag, Math.max(0.05, Math.min(0.95, q.x)), Math.max(0.14, q.y));
    }
    if (near && world.kit) { const o = world.kit.objs[near]; const at = o.at.clone(); at.y += Math.min(0.8, o.r * 0.6); const q = world.screen(at); hint.style.visibility = q.on ? '' : 'hidden'; place(hint, Math.max(0.1, Math.min(0.9, q.x)), Math.max(0.1, Math.min(0.92, q.y))); }
    if (world.me?.moving && now - stepped > 230) { stepped = now; fx('step'); }
    if (world.me && now - sent > 140) { const [x, y] = world.place(); const at = x + ',' + y; if (at !== sentAt) { sent = now; sentAt = at; send({ t: 'move', x, y }); } }
  }

  // the side panel: things to check while studying, then who is thinking
  function drawFocus() {
    const r = S.round; const sp = S.phase === 'turn' && r.speaker !== S.you && who(r.speaker);
    const want = S.phase === 'look' && r.playing ? 'look' : sp ? sp.id : '';
    log.hidden = react.hidden = want === 'look';
    if (want === focused) return;
    focused = want; focus.className = 'focus' + (want === 'look' ? ' study' : sp ? ' typing' : '');
    if (want === 'look') {
      focus.replaceChildren(h('h3', {}, 'Explore the room'), h('div.notes', {}, Object.entries(room.details).map(([k, d]) => {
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
      if (!picked) $$('.obj.hot', flat).forEach((o) => o.classList.remove('hot'));
      if (want === 'sit') act.replaceChildren(h('p', {}, 'You joined mid-round. You are in from the next room.'));
      else if (want === 'look') act.replaceChildren(h('p', {}, h('b.keys', {}, 'WASD'), h('b.touch', {}, 'Tap the floor'), ' to walk, drag to look around. Three of these are wrong for one of you, and nobody is told who.'));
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

  function drawRoom() {
    const r = S.round; const sig = r.view ? JSON.stringify(r.view) : 'dark'; if (sig === drawn) return; const changed = drawn !== null; drawn = sig;
    const paint = () => { near = null; hint.hidden = true; if (world) world.set(r.view); else { flat.hidden = false; flat.innerHTML = r.view ? roomSvg(r.room, r.view, '', true) : ''; } pic.classList.toggle('asleep', !r.view); note.hidden = !!r.view; note.textContent = r.dark ? 'The lights are out. Trust your memory.' : 'You are outside the door this round.'; };
    if (changed && !calm) { pic.classList.add('flick'); fx('flicker'); setTimeout(paint, 260); setTimeout(() => pic.classList.remove('flick'), 700); } else paint();
  }
  function drawPeople() {
    const ids = S.round.ids; const n = ids.length;
    for (const [id, tag] of people) if (!ids.includes(id)) { tag.remove(); people.delete(id); world?.remove(id); }
    ids.forEach((id, i) => {
      const p = who(id); if (!p) return;
      if (!people.has(id)) { const t = seatEl(p, { button: () => stare(id) }); if (id === S.you) { t.classList.add('you'); $('.seat-name', t).textContent = 'You'; } tags.append(t); people.set(id, t); if (!world) t.style.left = ((i + 0.5) / n) * 100 + '%'; }
      if (world && !world.people.has(id)) world.add(id, p.look, i, n, id === S.you);
    });
  }

  return { el, async start() {
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', drop);
    onPeer = (m) => (m.t === 'emote' ? shoutBy(m.id, m.n) : world?.peer(m.id, m.x, m.y));
    pic.classList.add('loading'); const m = await ready; pic.classList.remove('loading'); if (!el.isConnected) return;
    if (m) { world = new m.World(pic, r0.room, { near: (k) => { near = k; if (k) fx('near'); showHint(); }, pick: (k) => { if (canTalk()) choose(k); }, person: stare }); requestAnimationFrame(frame); }
    else { pic.classList.add('is-flat'); flat.addEventListener('click', (e) => { const k = e.target.closest('.obj')?.dataset.k; if (k && canTalk()) choose(k); }); }
    drawn = null; drawPeople(); drawRoom(); live = true;
  }, update() {
    const r = S.round;
    if (live) { drawPeople(); drawRoom(); }
    const sp = r.speaker && who(r.speaker);
    title.textContent = S.phase === 'look' ? 'Study the room' : S.phase === 'debate' ? 'Who sees it wrong?' : r.speaker === S.you ? 'Your turn. Say one thing you see' : `${sp?.name ?? 'Someone'} is speaking`;
    sub.textContent = S.phase === 'turn' && r.upNext ? (r.upNext === S.you ? 'You are next.' : `Next: ${nameOf(r.upNext)}`) : S.phase === 'debate' && r.shifted ? 'Something in the room just changed for everyone.' : room.name;
    el.classList.toggle('mine', canTalk());
    for (const [id, s] of people) {
      const stares = Object.values(r.gaze).filter((x) => x === id).length;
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
  if (me) body.append(h('div.album', {}, Object.entries(room.details).map(([k, d]) => { const b = h('button.shot', { type: 'button', onclick: () => { fx('thud'); send({ t: 'guess', key: k }); $$('.shot', body).forEach((x) => { x.disabled = true; }); b.classList.add('sel'); } }, h('span.shot-pic'), d.label); b.dataset.k = k; return b; })));
  else body.append(h('div.guess-mask', {}, v.odds.map(who).filter(Boolean).map((p) => h('div', { html: maskSvg(p.look, true) }))));
  return { el, start: () => { music('tense'); if (me) develop(body, S.round.room, S.round.view, Object.keys(room.details)); } };
}

// Fill the empty photo frames inside a box with close-ups of a room.
async function develop(box, id, view, keys, w, h2) { const p = await pictures(id, view, keys, w, h2); for (const k of keys) { const f = $(`[data-k="${k}"] .shot-pic`, box); if (!f) continue; if (p) f.replaceChildren(h('img', { src: p[k], alt: '' })); else f.innerHTML = roomSvg(id, view); f.classList.add('on'); } }

// ---- both rooms side by side ----
function board() {
  return h('ol.board', {}, [...S.players].sort((a, b) => b.score - a.score).map((p) => { const got = S.reveal?.points[p.id] || []; const n = got.reduce((s, g) => s + g.n, 0); return h('li' + (p.id === S.you ? '.me' : ''), {}, h('i', { html: faceSvg(p.look, S.reveal?.odds.includes(p.id)) }), h('span', {}, h('b', {}, p.name), h('small', {}, got.map((g) => g.why).join(' · '))), n ? h('em', {}, '+' + n) : null, h('strong', {}, p.score)); }));
}
function compare() {
  const r = S.round, v = S.reveal, room = roomById[r.room]; const hit = Object.values(v.guesses).filter((k) => v.diffs.includes(k)); const [title, sub] = outcome();
  const others = v.odds.map((x) => (x === S.you ? 'you' : nameOf(x))).join(' and ');
  const side = (cls, view, cap) => h('figure' + cls, {}, h('span.shot-pic'), h('figcaption', {}, h('small', {}, cap), view));
  const evidence = h('div.evidence', {}, v.diffs.map((k, i) => { const d = room.details[k]; const c = h('article.clue' + (hit.includes(k) ? '.hit' : ''), { style: `--i:${i}` }, h('h3', {}, d.label), side('.truth', d.opts[v.truth[k]], 'Everyone saw'), side('.lie', d.opts[v.wrong[k]], `${others[0].toUpperCase() + others.slice(1)} saw`)); c.dataset.k = k; return c; }));
  const whole = h('div.whole', {}, h('span.shot-pic')); whole.dataset.k = '*';
  const foot = h('div.compare-foot');
  const el = h('section.compare', {}, h('header.bar', {}, h('div', {}, h('h2.prompt', {}, title), h('p.sub', {}, sub)), timer()),
    v.odds.length ? evidence : h('div', {}, whole),
    board(), foot);
  return { el, async start() { fx(v.points[S.you]?.length ? 'win' : 'thud', 0.3); if (!v.odds.length) return develop(whole.parentNode, r.room, v.truth, ['*'], 960, 480); for (const [cls, view] of [['.truth', v.truth], ['.lie', v.wrong]]) { const p = await pictures(r.room, view, v.diffs); for (const k of v.diffs) { const f = $(`[data-k="${k}"] ${cls} .shot-pic`, el); if (p) f.replaceChildren(h('img', { src: p[k], alt: '' })); else f.innerHTML = roomSvg(r.room, view); f.classList.add('on'); } } }, update() { const last = r.n >= r.total; foot.replaceChildren(S.hostId === S.you ? h('button.btn.big', { type: 'button', onclick: () => send({ t: 'next' }) }, last ? 'See who won' : 'Next room') : h('p', {}, `${who(S.hostId)?.name ?? 'The host'} opens the next door.`)); } };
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
