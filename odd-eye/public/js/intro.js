// The opening: a crowd asleep in the dark, the lights, one room, and one friend who sees it differently.
import { bigEye, maskSvg, lookAt, colorOf, NAMES } from './masks.js';
import { roomSvg } from './rooms.js';
import { fx, unlock, music, babble } from './audio.js';
import { pictures } from './shots.js';

const SAME = { clock: 'nine', painting: 'ship', window: 'moon', lamp: 'on', books: 'five', candles: 'one', chair: 'empty', plant: 'alive', rug: 'stripes' }, DIFF = { ...SAME, clock: 'three', window: 'figure', painting: 'eye', lamp: 'off' };
const snap = (view) => pictures('study', view, ['*'], 900, 525).then((p) => (p ? `<img src="${p['*']}" alt="">` : roomSvg('study', view)));

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const OUT = 'cubic-bezier(.23,1,.32,1)', SPRING = 'cubic-bezier(.34,1.56,.64,1)';
export const ODD = 'frog'; // in the crowd, this one always looks the other way
const ORDER = ['goat', 'cat', 'crow', 'fox', 'frog', 'owl', 'rabbit', 'moth'];

export const logo = () => `<h1 class="logo" aria-label="Odd Eye"><span class="logo-eye">${bigEye({ round: true })}</span><span>d</span><span>d</span><em></em><span>E</span><span>y</span><span>e</span></h1>`;

export function crowdEl(onpick) {
  const el = document.createElement('div'); el.className = 'crowd';
  if (onpick) { el.setAttribute('role', 'radiogroup'); el.setAttribute('aria-label', 'Choose your character'); }
  ORDER.forEach((l, i) => {
    const b = document.createElement(onpick ? 'button' : 'div'); b.className = 'peep'; b.dataset.look = l; b.style.setProperty('--i', i); b.style.setProperty('--look', colorOf(l)); b.style.setProperty('--blink', (3.2 + ((i * 1.7) % 4)).toFixed(1) + 's');
    if (onpick) { b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', NAMES[l]); b.onclick = () => onpick(l); }
    b.innerHTML = maskSvg(l); el.append(b);
  });
  return el;
}
// Point every eye at a spot. The odd one looks away from it.
export function watch(crowd, x, y) {
  for (const b of crowd.children) {
    const svg = b.querySelector('.mask-svg');
    if (b.dataset.look === ODD) { const r = svg.getBoundingClientRect(); lookAt(svg, 2 * (r.left + r.width / 2) - x, 2 * (r.top + r.height / 2) - y); } else lookAt(svg, x, y);
  }
}

export function playIntro(root, { full = true } = {}) {
  return new Promise((finish) => {
    const stage = document.createElement('div'); stage.className = 'film asleep';
    stage.innerHTML = `<div class="film-sky"><i class="rings"></i></div><button class="gate-btn" type="button"><span>Tap to turn the lights on</span></button><div class="film-mid"></div><div class="film-floor"></div><button class="skip" type="button" hidden>Skip</button>`;
    const crowd = crowdEl(); stage.insertBefore(crowd, stage.querySelector('.gate-btn')); root.append(stage);
    const $ = (s) => stage.querySelector(s); const mid = $('.film-mid'), skip = $('.skip'), btn = $('.gate-btn');
    const film = full ? snap(SAME).then(async (a) => [a, await snap(DIFF)]) : null;
    let over = false, wake = null;
    const wait = (ms) => new Promise((r) => { if (over) return r(); const t = setTimeout(r, calm ? ms * 0.7 : ms); wake = () => { clearTimeout(t); r(); }; });
    const anim = (el, frames, duration, opts = {}) => el.animate(frames, { duration: calm ? 1 : duration, easing: OUT, fill: 'both', ...opts, delay: calm ? 0 : opts.delay ?? 0 });
    const esc = (e) => { if (e.key === 'Escape') end(); };
    const end = () => { if (over) return; over = true; wake?.(); removeEventListener('keydown', esc); stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).onfinish = () => stage.remove(); finish(); };
    addEventListener('keydown', esc); skip.onclick = end; btn.focus({ preventScroll: true });
    const peeps = [...crowd.children];
    const jump = (el, delay = 0, high = 30) => anim(el.querySelector('.mask-svg'), [{ transform: 'none' }, { transform: 'scale(1.1,.86)', offset: 0.18 }, { transform: `translateY(-${high}%) scale(.94,1.08)`, offset: 0.5 }, { transform: 'scale(1.08,.9)', offset: 0.8 }, { transform: 'none' }], 560, { delay, fill: 'none' });
    const say = (text) => { mid.querySelector('.say')?.remove(); const p = document.createElement('p'); p.className = 'say'; p.innerHTML = text.split(' ').map((w) => `<b>${w}</b>`).join(' '); mid.append(p); [...p.children].forEach((w, i) => anim(w, [{ transform: 'translateY(40%) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, { delay: i * 60, easing: SPRING })); };

    btn.onclick = async () => {
      btn.onclick = null; unlock(); fx('lights'); stage.classList.remove('asleep'); btn.classList.add('gone');
      peeps.forEach((p, i) => jump(p, 60 + Math.abs(i - 3.5) * 55)); peeps.forEach((p) => lookAt(p.querySelector('.mask-svg')));
      if (!full) { await wait(950); return end(); }
      skip.hidden = false; await wait(1000); if (over) return;
      music('lounge');
      const [same, diff] = await film; if (over) return;
      const card = document.createElement('div'); card.className = 'film-room'; card.innerHTML = same; mid.append(card);
      anim(card, [{ transform: 'translateY(-120%) rotate(-8deg)' }, { transform: 'rotate(-1deg)' }], 620, { easing: SPRING }); fx('pop', 0.15); fx('thud', 0.3);
      const at = () => { const r = card.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      peeps.forEach((p) => lookAt(p.querySelector('.mask-svg'), ...at()));
      say('Everyone sees the same room.');
      await wait(2700); if (over) return;
      fx('flicker'); card.classList.add('flick'); await wait(300); if (over) return;
      card.innerHTML = diff; card.classList.add('odd');
      const odd = peeps.find((p) => p.dataset.look === ODD); odd.classList.add('odd'); jump(odd, 0, 20); babble(ODD, 'wait who is that?');
      say('Except one of you.');
      await wait(1500); if (over) return;
      const r = odd.getBoundingClientRect(); fx('gaze'); peeps.forEach((p) => p !== odd && lookAt(p.querySelector('.mask-svg'), r.left + r.width / 2, r.top + r.height / 2));
      await wait(1500); if (over) return;
      anim(card, [{ transform: 'rotate(-1deg)' }, { transform: 'translateY(-130%) rotate(6deg)' }], 420, { easing: 'cubic-bezier(.5,0,.75,0)' }); odd.classList.remove('odd'); say('Find them.'); fx('sting');
      await wait(1700); end();
    };
    if (matchMedia('(hover: none)').matches) peeps.forEach((p, i) => lookAt(p.querySelector('.mask-svg'), innerWidth / 2 + (p.dataset.look === ODD ? 600 : 0), 0));
  });
}
