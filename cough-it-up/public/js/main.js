import { World, shot } from './world.js';
import { TICK, TUNE, BTN, LOOKS, LOOK_NAMES, ITEMS, PROPS, DOORS, walk } from './shared.js';
import { fx, music, unlock, toggleMute, isMuted, jingle } from './audio.js';

const $ = (s, el = document) => el.querySelector(s);
function h(tag, props = {}, ...kids) { const [n, ...c] = tag.split('.'); const el = document.createElement(n || 'div'); if (c.length) el.className = c.join(' '); for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k in el && k !== 'style') el[k] = v; else el.setAttribute(k, v); } el.append(...kids.flat().filter((x) => x != null && x !== false)); return el; }
const store = (k, v) => (v === undefined ? localStorage.getItem('cough.' + k) : localStorage.setItem('cough.' + k, v));
const TOUCH = matchMedia('(hover: none)').matches; const ui = $('#ui'), tags = $('#tags');
let calm = store('calm') ? store('calm') === '1' : matchMedia('(prefers-reduced-motion: reduce)').matches;
let toastT, shoutT; const toast = (s) => { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3500); };
function shout(text, sub = '', kind = '', ms = 2600) { const s = $('#shout'); s.replaceChildren(h('b', {}, text), sub ? h('span', {}, sub) : ''); s.className = 'on ' + kind; clearTimeout(shoutT); shoutT = setTimeout(() => { s.className = ''; }, ms); }

let world; try { world = new World($('#stage')); } catch (e) { console.error(e); ui.replaceChildren(h('section.home', {}, h('h1', {}, 'Cough It Up'), h('p', {}, 'This browser cannot draw 3D graphics. Try Chrome, Edge or Firefox.'))); throw e; }

// ---- connection ----
let ws, info = null, you = null, code = '', lan = null, belly = [], snaps = [], last = null, retry = 0, leaving = false, ping = 0;
const seat = { get: () => { try { return JSON.parse(sessionStorage.getItem('cough.seat')); } catch { return null; } }, set: (v) => (v ? sessionStorage.setItem('cough.seat', JSON.stringify(v)) : sessionStorage.removeItem('cough.seat')) };
const send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
function connect(first) {
  leaving = false; ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => { retry = 0; send(first); };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.t === 'w') return onWorld(m); if (m.t === 'pong') { ping = performance.now() - m.at; return; } if (m.t === 'belly') { belly = m.b; drawBelly(); return; }
    if (m.t === 'welcome') { you = m.you; code = m.code; lan = m.lan; seat.set({ code: m.code, key: m.key }); history.replaceState(null, '', '?room=' + m.code); snaps = []; seq = 0; todo = []; me = null; screen = ''; }
    else if (m.t === 'info') { info = m; route(); } else if (m.t === 'error') { toast(m.text); if (m.gone) home(); } else if (m.t === 'kicked') { home(); toast('The host removed you from the room.'); }
  };
  ws.onclose = (e) => { if (leaving) return; if (e.code === 4000) { home(); return toast('You opened this room in another tab.'); } const s = seat.get(); if (s && retry++ < 10) { toast('Connection lost. Getting you back in…'); setTimeout(() => connect({ t: 'join', ...s }), 500 * retry); } else { home(); toast('Could not reach the room. Check your connection.'); } };
}
setInterval(() => send({ t: 'ping', at: performance.now() }), 3000);

// ---- moving: your own character answers at once, and the server gently corrects it ----
let seq = 0, todo = [], me = null, off = { x: 0, z: 0 }, owed = 0, taps = 0; const held = new Set(); const stick = { x: 0, z: 0 }; let hold = 0;
const mine = () => last?.p.find((p) => p[0] === you);
const speedOf = (st, b) => (st === 'free' ? (b & BTN.sneak ? TUNE.sneak : TUNE.run) : st === 'hold' ? TUNE.carry : 0);
const live = () => last && ['lobby', 'play', 'dive'].includes(last.ph);
function onWorld(m) {
  m.at = performance.now(); last = m; snaps.push(m); if (snaps.length > 12) snaps.shift(); const p = mine();
  todo = todo.filter((i) => i.s > m.a);
  if (p) { const st = p[4]; const was = me; me = { x: p[1], z: p[2], dir: p[3], vx: p[10], vz: p[11], st }; if (live() && speedOf(st, 0)) { for (const i of todo) walk(me, i.x, i.z, speedOf(st, i.b)); if (was) { off.x += was.x - me.x; off.z += was.z - me.z; if (Math.hypot(off.x, off.z) > 1.6) off = { x: 0, z: 0 }; } } else off = { x: 0, z: 0 }; }
  for (const e of m.e || []) react(e);
}
function stepInput() {
  if (!ws || ws.readyState !== 1 || !last || document.hidden) return; let x = stick.x, z = stick.z; if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1; if (held.has('KeyD') || held.has('ArrowRight')) x += 1; if (held.has('KeyW') || held.has('ArrowUp')) z -= 1; if (held.has('KeyS') || held.has('ArrowDown')) z += 1;
  const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } let b = hold | taps; taps = 0; if (held.has('KeyE') || held.has('Enter')) b |= BTN.use; if (held.has('ShiftLeft') || held.has('ShiftRight')) b |= BTN.sneak; if (held.has('Space')) b |= BTN.shove; if (held.has('KeyF')) b |= BTN.grab; if (held.has('KeyQ')) b |= BTN.spit;
  const i = { t: 'i', s: ++seq, x: +x.toFixed(2), z: +z.toFixed(2), b }; send(i); todo.push(i); if (todo.length > 60) todo.shift(); if (me && live() && speedOf(me.st, b)) walk(me, i.x, i.z, speedOf(me.st, b));
}
const TAPS = { Space: BTN.shove, KeyF: BTN.grab, KeyQ: BTN.spit, KeyE: BTN.use, Enter: BTN.use }; const typing = (e) => /INPUT|TEXTAREA/.test(e.target.tagName);
addEventListener('keydown', (e) => { if (typing(e) || !info || e.ctrlKey || e.metaKey || e.altKey) return; if (e.target.closest?.('button, a, dialog') && ['Space', 'Enter'].includes(e.code)) return; if (/^(Key[WASDEFQ]|Arrow|Space|Shift|Enter)/.test(e.code)) { e.preventDefault(); unlock(); if (!e.repeat) { held.add(e.code); taps |= TAPS[e.code] || 0; } } });
addEventListener('keyup', (e) => held.delete(e.code)); addEventListener('blur', () => { held.clear(); hold = 0; stick.x = stick.z = 0; });
$('#stage').addEventListener('pointerdown', (e) => { if (!info || TOUCH) return; document.activeElement?.blur?.(); if (e.button === 0) taps |= BTN.shove; if (e.button === 2) taps |= BTN.grab; }); $('#stage').addEventListener('contextmenu', (e) => e.preventDefault());

// ---- what happened ----
const who = (id) => info?.players.find((p) => p.id === id); const name = (id) => (id === you ? 'You' : who(id)?.name ?? 'Someone');
function react(e) {
  world.event(e); const self = e.id === you, near = e.id ? 1 : 0;
  const S = { shove: 'shove', hit: 'bonk', splat: 'bonk', grab: 'grab', fling: 'shove', free: 'pop', shaken: 'spill', spit: 'spit', burp: 'burp', open: 'pop', door: 'door', unlock: 'unlock', dive: 'hop', go: 'title', miss: 'shove', wriggle: 'wriggle', fake: 'burp', keygone: 'gulp' }[e.e]; if (S) fx(S); if (e.e === 'gulp' && self) fx('gulp');
  switch (e.e) {
    case 'jingle': { const at = me || { x: 0, z: 0 }; jingle(Math.max(0.12, 1 - Math.hypot(e.x - at.x, e.z - at.z) / TUNE.jingleRange)); if (Math.hypot(e.x - at.x, e.z - at.z) > 0.8) note(e.x, e.z); else flashBelly(); break; }
    case 'got': if (e.kind === 'key') { fx('key'); shout('You swallowed the key!', 'Act normal. Running makes it jingle.', 'gold', 3600); } else if (e.kind) shout(`You swallowed a ${ITEMS[e.kind].name}`, e.kind === 'bell' ? 'It jingles just like the key.' : 'Spit it at someone with Q.', 'small', 1900); else shout('Nothing in there', '', 'small', 1100); break;
    case 'full': shout('Your belly is full', 'Spit something out with Q.', 'small', 1800); break;
    case 'go': shout('Find the key!', 'Someone will swallow it. Shake it out of them.', '', 2600); break;
    case 'grab': if (self) shout('Wriggle free!', TOUCH ? 'Tap SHOVE as fast as you can' : 'Mash SPACE', 'red', 2200); break;
    case 'shaken': if (e.key) shout('The key is loose!', `Out of ${self ? 'you' : who(e.id)?.name}`, 'gold', 2200); else if (e.by === you) shout(e.n ? 'Only junk' : 'Just a burp', `${who(e.id)?.name} did not have it.`, 'small', 1700); break;
    case 'keygone': shout(`${name(e.id)} swallowed the key!`, self ? 'Run!' : 'Get them!', 'gold', 2200); break;
    case 'door': shout('The door is here!', 'Whoever has the key must cough it up there.', '', 3400); break;
    case 'cough': if (!self) toast(`${name(e.id)} is coughing at the door!`); break;
    case 'fake': shout(e.kind ? `${name(e.id)} coughed up a ${ITEMS[e.kind].name}` : `${name(e.id)} just burped`, 'No key there.', 'small', 2000); break;
    case 'glow': shout('The key is glowing!', 'No more hiding it.', 'gold', 3000); break;
    case 'unlock': shout(self ? 'You unlocked it!' : `${name(e.id)} got out!`, self ? '3 points' : 'Dive through before it shuts!', 'gold', 2600); break;
    case 'dive': if (self) shout('You made it!', '1 point', '', 1500); break;
    case 'splat': if (self) toast(`Hit by a flying ${ITEMS[e.kind].name}.`); break;
  }
}
const notes = []; function note(x, z) { const el = h('i.note', {}, '♪'); tags.append(el); notes.push({ el, x: x + (Math.random() - 0.5) * 1.2, z: z + (Math.random() - 0.5) * 1.2, t: 0 }); }

// ---- screens ----
let screen = ''; const portrait = (look, cls = '') => h('img' + cls, { src: shot('look', look), alt: '' });
function home() {
  leaving = true; ws?.close(); ws = null; seat.set(null); info = null; last = null; me = null; belly = []; snaps = []; screen = 'home'; document.body.dataset.screen = 'home'; history.replaceState(null, '', location.pathname + (location.search.includes('room=') && !code ? location.search : '')); music(null);
  const inv = new URLSearchParams(location.search).get('room')?.toUpperCase().slice(0, 4) || ''; let look = LOOKS.includes(store('look')) ? store('look') : LOOKS[Math.floor(Math.random() * 8)];
  const nm = h('input', { id: 'name', maxLength: 14, autocomplete: 'nickname', value: store('name') || '' }); const cd = h('input.code', { id: 'code', maxLength: 4, autocomplete: 'off', spellcheck: false, value: inv });
  const go = (m) => { if (!nm.value.trim()) { nm.focus(); return toast('Enter your name first.'); } unlock(); store('name', nm.value.trim()); store('look', look); connect({ ...m, name: nm.value.trim(), look }); };
  const join = (e) => { e?.preventDefault(); if (cd.value.trim().length !== 4) { cd.focus(); return toast('Room codes have four letters.'); } go({ t: 'join', code: cd.value.trim() }); };
  const pick = h('fieldset.cast', {}, h('legend', {}, 'Pick a character'), h('div', {}, LOOKS.map((l) => h('label', { title: LOOK_NAMES[l] }, h('input', { type: 'radio', name: 'look', checked: l === look, onchange: () => { look = l; unlock(); fx('tap'); hero = l; } }), portrait(l), h('span.sr', {}, LOOK_NAMES[l])))));
  hero = look;
  ui.replaceChildren(h('section.home', {}, h('div.panel', {}, h('h1', {}, h('span', {}, 'Cough'), ' ', h('span', {}, 'It Up')), h('p', {}, 'Someone swallowed the key. Shake it out of them.'), pick, h('label.field', {}, 'Your name', nm), inv ? h('form', { onsubmit: join }, h('button.btn.big', {}, `Join room ${inv}`), h('details', {}, h('summary', {}, 'Use a different code'), h('label.field', {}, 'Room code', cd))) : h('div.start', {}, h('button.btn.big', { type: 'button', onclick: () => go({ t: 'create' }) }, 'Start a room'), h('form.join', { onsubmit: join }, h('label.field', {}, 'Got a code?', cd), h('button.btn.alt', {}, 'Join'))), h('button.link', { type: 'button', onclick: help }, 'How to play'))));
  nm.addEventListener('keydown', (e) => { if (e.key === 'Enter') (inv ? join() : go({ t: 'create' })); });
}
function help() {
  const K = (k, t) => h('li', {}, h('kbd', {}, k), t); const d = h('dialog', { onclose: () => d.remove(), onclick: (e) => { if (e.target === d) d.close(); } }, h('div', {}, h('h2', {}, 'How to play'), h('ol', {}, h('li', {}, 'Ransack the furniture. Whatever you find, you swallow.'), h('li', {}, 'One of those things is the key. Only the person who swallowed it knows.'), h('li', {}, 'Grab people and shake them until everything falls out.'), h('li', {}, 'A door appears. Stand at it and cough up the key to unlock it. The lock remembers earlier coughs, so you can finish somebody else’s work.'), h('li', {}, 'First out gets 3 points. Dive through after them for 1.')),
    TOUCH ? null : h('ul.keys', {}, K('W A S D', 'Run'), K('Shift', 'Tiptoe, so your belly stays quiet'), K('E', 'Hold to search, swallow or cough'), K('F', 'Grab and shake'), K('Space', 'Shove, throw, or wriggle free'), K('Q', 'Spit')), h('button.btn', { type: 'button', onclick: () => d.close() }, 'Got it'))); document.body.append(d); d.showModal();
}
const isHost = () => info?.host === you;
function route() {
  if (document.body.dataset.screen !== info.phase) $('#toast').classList.remove('on');
  document.body.dataset.screen = info.phase; const s = { lobby: 'lobby', result: 'result', final: 'final' }[info.phase] || 'play'; if (s !== screen) { screen = s; ui.replaceChildren(); ({ lobby, result, final, play })[s](); }
  music({ lobby: 'lounge', final: 'lounge', play: 'tense', dive: 'heat' }[info.phase] || null); refresh?.();
}
let refresh = null;
function lobby() {
  const link = () => (['localhost', '127.0.0.1'].includes(location.hostname) && lan ? lan : location.origin) + '/?room=' + code; const copy = async () => { try { await navigator.clipboard.writeText(link()); toast('Invite link copied.'); } catch { prompt('Copy this link:', link()); } };
  const list = h('ul.guests'), start = h('button.btn.big', { type: 'button', onclick: () => { document.activeElement.blur(); send({ t: 'start' }); } }), bot = h('button.btn.alt', { type: 'button', onclick: (e) => { fx('pop'); send({ t: 'bot' }); e.currentTarget.blur(); } }, 'Add a bot'), wait = h('p');
  ui.append(h('section.lobby', {}, h('header', {}, h('h1', { 'aria-label': 'Room code ' + [...code].join(' ') }, [...code].map((c) => h('span', {}, c))), h('button.btn', { type: 'button', onclick: copy }, 'Copy invite link')), h('aside.panel', {}, h('h2', {}, 'In the room'), list, bot, start, wait, h('div.row', {}, h('button.link', { type: 'button', onclick: help }, 'How to play'), h('button.link', { type: 'button', onclick: () => { send({ t: 'leave' }); code = ''; history.replaceState(null, '', '/'); home(); } }, 'Leave'))), h('p.tip', {}, TOUCH ? 'Warm up: run about, shove and grab each other.' : h('span', {}, 'Warm up while you wait: ', h('kbd', {}, 'WASD'), ' run, ', h('kbd', {}, 'Space'), ' shove, ', h('kbd', {}, 'F'), ' grab')))); pads();
  refresh = () => {
    const n = info.players.length; for (const p of info.players) { let li = list.querySelector(`[data-id="${p.id}"]`); if (!li) { li = h('li', {}, portrait(p.look), h('span'), p.id === you ? null : h('button.kick', { type: 'button', 'aria-label': 'Remove ' + p.name, onclick: () => send({ t: 'kick', id: p.id }) }, '×')); li.dataset.id = p.id; list.append(li); } $('span', li).textContent = p.name + (p.id === you ? ' (you)' : '') + (p.id === info.host ? ', host' : '') + (p.online ? '' : ', reconnecting'); const k = $('.kick', li); if (k) k.hidden = !isHost(); } for (const li of [...list.children]) if (!who(li.dataset.id)) li.remove();
    bot.hidden = !isHost() || n >= 8; start.hidden = !isHost(); start.disabled = n < 2; start.textContent = n < 2 ? 'Need one more' : 'Start'; wait.textContent = isHost() ? (n < 4 ? 'Best with four or more.' : '') : `Waiting for ${who(info.host)?.name ?? 'the host'} to start.`;
  };
}
let hud = {};
function play() {
  hud = { clock: h('div.clock', { role: 'timer' }, h('b'), h('span')), score: h('ol.score'), belly: h('div.belly', {}, h('span', {}, 'Your belly'), h('div')), prompt: h('div.prompt', { hidden: true }, h('kbd'), h('span'), h('i')), bars: h('div.bars', { hidden: true }, h('b'), h('i.esc'), h('i.prog')) };
  ui.append(h('section.hud', {}, hud.clock, hud.score, hud.belly, TOUCH ? null : h('ul.keys.hints', {}, [['WASD', 'Run'], ['Shift', 'Tiptoe'], ['E', 'Search'], ['F', 'Grab'], ['Space', 'Shove'], ['Q', 'Spit']].map(([k, t]) => h('li', {}, h('kbd', {}, k), t))))); tags.append(hud.prompt, hud.bars); pads(); drawBelly();
  refresh = () => hud.score.replaceChildren(...[...info.players].sort((a, b) => b.score - a.score).map((p) => h('li' + (p.id === you ? '.me' : ''), {}, portrait(p.look), h('span', {}, p.name), h('b', {}, p.score))));
}
function drawBelly() { if (!hud.belly?.isConnected) return; const box = $('div', hud.belly); box.replaceChildren(...[0, 1, 2].map((i) => h('i' + (belly[i] ? '' : '.none') + (belly[i] === 'key' ? '.key' : ''), { title: belly[i] ? ITEMS[belly[i]].name : 'Empty' }, belly[i] ? h('img', { src: shot('item', belly[i]), alt: ITEMS[belly[i]].name }) : null))); hud.belly.classList.toggle('has', belly.includes('key')); }
function flashBelly() { hud.belly?.animate?.([{ transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], 220); }
function result() {
  const w = who(info.winner), stuck = info.locked.map((id) => name(id)); const title = w ? (w.id === you ? 'You got out first!' : `${w.name} got out first`) : 'Nobody got out'; fx(w?.id === you ? 'win' : 'sting');
  ui.append(h('section.over', {}, h('div.panel', {}, h('p', {}, `Round ${info.round} of ${info.rounds}`), h('h1', {}, title), stuck.length ? h('p.stuck', {}, 'Locked in: ' + stuck.join(', ')) : h('p', {}, 'Everybody else dived through.'), board()))); refresh = null;
}
const board = () => h('ol.board', {}, [...info.players].sort((a, b) => b.score - a.score).map((p) => h('li' + (p.id === you ? '.me' : ''), {}, portrait(p.look), h('span', {}, p.name), h('b', {}, p.score))));
function final() {
  const s = [...info.players].sort((a, b) => b.score - a.score), top = s.filter((p) => p.score === s[0].score); fx('win'); const best = (k) => { const m = Math.max(...s.map((p) => p.stats[k])); const w = s.filter((p) => p.stats[k] === m); return m > 0 && w.length === 1 ? w[0] : null; };
  const aw = [['shaken', 'Shook the most people'], ['fooled', 'Best fake cougher']].map(([k, t]) => { const p = best(k); return p && h('li', {}, portrait(p.look), h('span', {}, `${p.name}: ${t.toLowerCase()}`)); }); const again = h('button.btn.big', { type: 'button', onclick: () => send({ t: 'start' }) }, 'Play again'), back = h('button.link', { type: 'button', onclick: () => send({ t: 'lobby' }) }, 'Back to the room'), wait = h('p');
  ui.append(h('section.over', {}, h('div.panel', {}, h('div.win', {}, top.slice(0, 3).map((p) => portrait(p.look))), h('h1', {}, top.length > 1 ? top.length > 3 ? `${top.length}-way tie` : `${top.slice(0, -1).map((p) => p.name).join(', ')} and ${top.at(-1).name} tie` : top[0].id === you ? 'You win!' : `${top[0].name} wins!`), board(), aw.some(Boolean) ? h('ul.awards', {}, aw) : null, h('div.row', {}, again, back, wait)))); refresh = () => { again.hidden = back.hidden = !isHost(); wait.textContent = isHost() ? '' : `Waiting for ${who(info.host)?.name ?? 'the host'}.`; };
}
// ---- touch controls ----
function pads() {
  if (!TOUCH) return; const knob = h('i'), pad = h('div.stick', {}, knob); let id = null; const move = (e) => { if (e.pointerId !== id) return; const b = pad.getBoundingClientRect(); let x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = l < 0.18 ? 0 : x; stick.z = l < 0.18 ? 0 : y; knob.style.transform = `translate(${x * 40}px, ${y * 40}px)`; }; const up = (e) => { if (e.pointerId !== id) return; id = null; stick.x = stick.z = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerdown', (e) => { id = e.pointerId; pad.setPointerCapture(id); unlock(); move(e); }); pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  const b = (cls, text, bit) => { const el = h('button.' + cls, { type: 'button' }, text); el.addEventListener('pointerdown', (e) => { e.preventDefault(); unlock(); hold |= bit; taps |= bit; el.setPointerCapture(e.pointerId); }); for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { hold &= ~bit; }); el.addEventListener('contextmenu', (e) => e.preventDefault()); return el; };
  ui.append(h('div.touch', {}, pad, h('div.buttons', {}, b('use', 'Use', BTN.use), b('grab', 'Grab', BTN.grab), b('shove', 'Shove', BTN.shove), b('spit', 'Spit', BTN.spit))));
}

// ---- every frame ----
const mix = (a, b, k) => a + (b - a) * k; const mixA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k; const names = new Map(); let hero = 'goat';
function people(now) { // everyone else is drawn a moment in the past, so they glide between updates
  const at = now - 110; let a = snaps[0], b = snaps[0]; for (const s of snaps) { if (s.at <= at) a = s; b = s; if (s.at > at) break; } const k = b.at > a.at ? Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at))) : 1; const old = new Map(a.p.map((p) => [p[0], p]));
  return last.p.map((n) => { const q = b.p.find((p) => p[0] === n[0]) || n, o = old.get(n[0]) || q; const self = n[0] === you && me && live() && speedOf(n[4], 0); const far = Math.hypot(q[1] - o[1], q[2] - o[2]) > 3; const r = { id: n[0], look: who(n[0])?.look || 'cat', st: n[4], prog: n[5], esc: n[6], other: n[7], safe: n[8], glow: n[9] }; if (self) return { ...r, x: me.x + off.x, z: me.z + off.z, dir: me.dir, vx: me.vx, vz: me.vz }; return { ...r, x: far ? q[1] : mix(o[1], q[1], k), z: far ? q[2] : mix(o[2], q[2], k), dir: mixA(o[3], q[3], k), vx: mix(o[10], q[10], k), vz: mix(o[11], q[11], k) }; });
}
function target() { // the same question the server asks, to label the E button
  const p = me; if (!p || last.ph !== 'play') return null; if (belly.length < TUNE.belly && last.i.some((i) => i[1] === 'key' && i[4] < 0.4 && Math.hypot(p.x - i[2], p.z - i[3]) < 1.05)) return 'Swallow the KEY'; const d = last.d; if (d && !d[1] && Math.hypot(p.x - DOORS[d[0]].x, p.z - DOORS[d[0]].z) < TUNE.doorReach) return belly.includes('key') ? 'Cough it up!' : 'Fake a cough';
  if (belly.length < TUNE.belly) { const it = last.i.filter((i) => i[4] < 0.4 && Math.hypot(p.x - i[2], p.z - i[3]) < 1.05).sort((a, b) => (b[1] === 'key') - (a[1] === 'key'))[0]; if (it) return `Swallow the ${ITEMS[it[1]].name}`; }
  let best = null, far = 1; PROPS.forEach((o, i) => { if (last.o & (1 << i)) return; const q = Math.hypot(Math.max(Math.abs(p.x - o.x) - o.w / 2, 0), Math.max(Math.abs(p.z - o.z) - o.d / 2, 0)); if (q < far) { far = q; best = o; } }); return best && `Search the ${best.name}`;
}
const pin = (el, x, y, z) => { const s = world.screen(x, y, z); el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`; el.classList.toggle('gone', !s.on); };
let tick = 0, buzzT = 0, said = -1;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - (frame.was ?? now)) / 1000); frame.was = now; if (document.hidden) return;
  if (!info || !last) { demo(dt, now / 1000); return; }
  owed = Math.min(0.2, owed + dt); while (owed >= TICK) { owed -= TICK; stepInput(); } off.x *= Math.exp(-dt * 12); off.z *= Math.exp(-dt * 12);
  const list = people(now); world.setPeople(list); world.setItems(last.i); world.setProps(last.o); world.setDoor(last.d); const self = list.find((p) => p.id === you); const away = !self || ['out', 'watch'].includes(self.st);
  world.draw(dt, { focus: last.ph === 'lobby' ? { x: self ? self.x * 0.4 + 1.6 : 0, z: 0.4 } : away ? { x: 0, z: 0 } : self, far: away || last.ph === 'result' || last.ph === 'final' ? 1.25 : 1, still: calm });
  // names over heads
  const seen = new Set(); for (const p of list) { if (['out', 'watch'].includes(p.st)) continue; seen.add(p.id); let el = names.get(p.id); if (!el) { el = h('b.name', {}, ''); names.set(p.id, el); tags.append(el); } const nm = (p.id === you ? 'You' : who(p.id)?.name || ''); if (el.textContent !== nm) el.textContent = nm; el.classList.toggle('me', p.id === you); el.classList.toggle('lit', !!p.glow); pin(el, p.x, p.st === 'held' ? 2.7 : 1.62, p.z); } for (const [id, el] of names) if (!seen.has(id)) { el.remove(); names.delete(id); }
  for (let i = notes.length - 1; i >= 0; i--) { const n = notes[i]; n.t += dt; if (n.t > 1) { n.el.remove(); notes.splice(i, 1); } else { pin(n.el, n.x, 1.3 + n.t, n.z); n.el.style.opacity = 1 - n.t; } }
  if (screen === 'play' && hud.clock) {
    const s = Math.max(0, Math.ceil(last.l)); $('b', hud.clock).textContent = s; $('span', hud.clock).textContent = last.ph === 'intro' ? 'Get ready' : last.ph === 'dive' ? 'Dive!' : last.d ? 'until you are all locked in' : 'until the door appears'; hud.clock.classList.toggle('low', s <= 10 && !!last.d); if (s !== said) { said = s; if ((s <= 10 && last.d) || (last.ph === 'intro' && s <= 3)) fx('tick'); }
    const st = self?.st, t = st === 'free' ? target() : null, work = ['search', 'gulp', 'cough'].includes(st); const lock = last.d ? last.d[2] : 0; hud.prompt.hidden = !(t || work); if (t || work) { $('kbd', hud.prompt).textContent = TOUCH ? 'USE' : 'E'; $('span', hud.prompt).textContent = work ? { search: 'Searching…', gulp: 'Gulp!', cough: 'Coughing…' }[st] : t; $('i', hud.prompt).style.width = (st === 'cough' ? (belly.includes('key') ? lock : 0) : work ? self.prog : 0) * 100 + '%'; hud.prompt.classList.toggle('key', !!t && /KEY|Cough it/.test(t)); pin(hud.prompt, self.x, 2.15, self.z); }
    const pair = self && self.other && list.find((p) => p.id === self.other); const inHold = pair && (st === 'held' || st === 'hold'); hud.bars.hidden = !inHold; if (inHold) { const v = st === 'held' ? self : pair, g = st === 'held' ? pair : self; $('b', hud.bars).textContent = st === 'held' ? (TOUCH ? 'TAP SHOVE!' : 'MASH SPACE!') : TOUCH ? 'SHAKING! Shove to throw' : 'SHAKING! Space to throw'; $('.esc', hud.bars).style.setProperty('--v', v.esc); $('.prog', hud.bars).style.setProperty('--v', g.prog); pin(hud.bars, g.x, 3.2, g.z); }
    if (last.d && !last.d[1]) { hud.lock ??= h('div.lock', {}, h('span'), h('i')); if (!hud.lock.isConnected) tags.append(hud.lock); const d = DOORS[last.d[0]]; $('span', hud.lock).textContent = lock ? `Lock ${Math.round(lock * 100)}% open` : 'Locked'; $('i', hud.lock).style.width = lock * 100 + '%'; pin(hud.lock, d.x, 3.9, d.z); const q = world.screen(d.x, 1.4, d.z); arrow(q); } else { hud.lock?.remove(); arrow(null); }
  } else { hud.prompt?.remove(); hud.bars?.remove(); hud.lock?.remove(); arrow(null); }
  if (now > buzzT) { buzzT = now + 170; const any = (s) => list.some((p) => p.st === s); if (any('hold')) fx('rattle'); if (any('cough') && (tick = (tick + 1) % 3) === 0) fx('cough'); if (any('search') && Math.random() < 0.8) fx('rummage'); }
}
let ar; function arrow(q) { if (!q || q.on && q.x > 30 && q.x < world.w - 30 && q.y > 30) { if (ar) ar.hidden = true; return; } ar ??= h('div.arrow', {}, 'Door'); if (!ar.isConnected) tags.append(ar); ar.hidden = false; const x = Math.max(60, Math.min(world.w - 60, q.x)), y = Math.max(110, Math.min(world.h - 140, q.y)); ar.style.transform = `translate(${x}px, ${y}px)`; }

// The title screen: one of them has it, and the other one knows.
let demoT = 0, demoItems = [], demoN = 0;
function demo(dt, t) {
  for (const [, el] of names) el.remove(); names.clear(); tags.replaceChildren(); demoT += dt; const c = demoT % 5.2; const other = LOOKS[(LOOKS.indexOf(hero) + 3) % 8], third = LOOKS[(LOOKS.indexOf(hero) + 5) % 8]; const shakeIt = c < 3.6; const side = innerWidth > 900 ? 1.5 : 0;
  if (c < dt * 1.5) demoItems = []; if (shakeIt && demoItems.length < Math.floor(c / 0.6)) { const kind = ['duck', 'sock', 'fish', 'spoon', 'dice', 'key'][demoItems.length % 6]; const a = demoN++ * 2.1; demoItems.push([demoN, kind, side + 0.8 + Math.sin(a) * 1.5, 1.3 + Math.abs(Math.cos(a)) * 1.3, 0]); }
  const base = { prog: 0, esc: 0, safe: 0, glow: 0, vx: 0, vz: 0 }; const run = Math.sin(t * 0.7) * 3; world.setPeople([{ ...base, id: 'A', look: hero, x: side, z: 1, dir: 1.1, st: shakeIt ? 'hold' : 'free', other: 'B' }, { ...base, id: 'B', look: other, x: side + 1.1, z: 1.7, dir: 0.3, st: shakeIt ? 'held' : 'stun', other: 'A' }, { ...base, id: 'C', look: third, x: side + 3.4 + run * 0.3, z: -0.4, dir: Math.cos(t * 0.7) > 0 ? 1.4 : -1.4, vx: 2.4, st: 'free' }]); world.setItems(demoItems); world.setProps(0); world.setDoor(null); world.draw(dt, { focus: { x: side ? 0.2 : 0.6, z: innerWidth > 900 ? 1.4 : 2.1 }, far: 0.74, still: calm });
}
addEventListener('pointerdown', unlock); const mute = $('#mute'), cm = $('#calm'); const pref = () => { mute.textContent = isMuted() ? 'Sound off' : 'Sound on'; cm.textContent = calm ? 'Screen shake off' : 'Screen shake on'; }; mute.onclick = () => { unlock(); toggleMute(); pref(); mute.blur(); }; cm.onclick = () => { calm = !calm; store('calm', calm ? '1' : '0'); pref(); cm.blur(); }; pref();
await document.fonts.load('40px "Titan One"').catch(() => {}); const s = seat.get(), inv = new URLSearchParams(location.search).get('room'); if (s && (!inv || inv.toUpperCase() === s.code)) connect({ t: 'join', ...s }); else home(); requestAnimationFrame(frame);
window.__game = () => ({ ping: Math.round(ping), quality: world.gl.getPixelRatio(), calls: world.gl.info.render.calls, tris: world.gl.info.render.triangles, me, last, belly, off });
