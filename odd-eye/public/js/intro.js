// The opening film. Five short shots, skippable at any time.
import { bigEye, maskSvg, LOOKS, lookAt } from './masks.js';
import { ROOMS, roomSvg, C } from './rooms.js';
import { fx, unlock, music } from './audio.js';

const EASE = 'cubic-bezier(.7,0,.2,1)';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function playIntro(root, { full = true } = {}) {
  return new Promise((finish) => {
    const stage = document.createElement('div');
    stage.className = 'film';
    stage.innerHTML = `
      <div class="shot gate"><button class="gate-btn" type="button">${bigEye({ cls: 'shut' })}<span>Open your eye</span></button></div>
      <button class="skip" type="button" hidden>Skip</button>`;
    root.append(stage);
    const skip = stage.querySelector('.skip');
    let over = false; let wake = null;
    const end = () => { if (over) return; over = true; wake?.(); stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).onfinish = () => stage.remove(); removeEventListener('keydown', esc); finish(); };
    const esc = (e) => { if (e.key === 'Escape') end(); };
    addEventListener('keydown', esc);
    skip.onclick = end;
    const wait = (ms) => new Promise((r) => { if (over) return r(); const t = setTimeout(r, ms); wake = () => { clearTimeout(t); r(); }; });
    const anim = (el, frames, duration, opts = {}) => el.animate(frames, { duration: calm ? 1 : duration, easing: EASE, fill: 'both', ...opts });
    const shot = (cls, html) => { const s = document.createElement('div'); s.className = 'shot ' + cls; s.innerHTML = html; stage.insertBefore(s, skip); return s; };
    const bars = async (color) => {
      const b = document.createElement('div'); b.className = 'bars'; b.style.color = color; b.innerHTML = '<i></i>'.repeat(6); stage.insertBefore(b, skip); fx('wipe');
      [...b.children].forEach((e, i) => anim(e, [{ transform: `translateY(${i % 2 ? 102 : -102}%)` }, { transform: 'translateY(0)' }], 480, { delay: calm ? 0 : i * 45 }));
      await wait(760);
      return () => { [...b.children].forEach((e, i) => anim(e, [{ transform: 'translateY(0)' }, { transform: `translateY(${i % 2 ? -102 : 102}%)` }], 480, { delay: calm ? 0 : i * 45 })); setTimeout(() => b.remove(), 900); };
    };
    const words = (el) => [...el.querySelectorAll('.say b')].forEach((w, i) => anim(w, [{ transform: 'translateY(110%) rotate(6deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 520, { delay: calm ? 0 : i * 85 }));
    const say = (s) => `<p class="say">${s.split(' ').map((w) => `<span><b>${w}</b></span>`).join(' ')}</p>`;

    const gate = stage.querySelector('.gate'); const btn = stage.querySelector('.gate-btn');
    btn.focus({ preventScroll: true });
    btn.onclick = async () => {
      btn.onclick = null; unlock();
      const eye = btn.querySelector('.big-eye'); eye.classList.remove('shut'); fx('sting'); btn.classList.add('open');
      if (!full) { await wait(900); return end(); }
      skip.hidden = false; music('tense');
      await wait(1300); if (over) return;
      anim(eye, [{ transform: 'scale(1)' }, { transform: 'scale(9)' }], 1100); fx('roll');
      await wait(900); if (over) return;

      // Shot 2: four windows, one room
      let lift = await bars(C.ink); if (over) return; gate.remove();
      const room = ROOMS[0];
      const v = { clock: 'nine', painting: 'ship', window: 'moon', lamp: 'on', books: 'five', candles: 'one', chair: 'empty', plant: 'alive', rug: 'stripes' };
      const two = shot('four', `<div class="panes">${[0, 1, 2, 3].map(() => `<div class="pane">${roomSvg(room.id, v)}</div>`).join('')}</div>${say('Everyone walks into the same room.')}`);
      lift(); words(two);
      two.querySelectorAll('.pane').forEach((p, i) => anim(p, [{ transform: `translateY(60vh) rotate(${i % 2 ? 9 : -9}deg)` }, { transform: `rotate(${[-1.5, 1, -0.8, 1.6][i]}deg)` }], 700, { delay: 180 + i * 130 }));
      [0.3, 0.43, 0.56, 0.69].forEach((d) => fx('thud', d));
      await wait(3100); if (over) return;
      const odd = two.querySelectorAll('.pane')[2];
      fx('flicker'); odd.classList.add('flick');
      await wait(380); if (over) return;
      odd.innerHTML = roomSvg(room.id, { ...v, clock: 'three', window: 'figure', chair: 'cat', lamp: 'off' }); odd.classList.add('odd'); fx('sting');
      two.querySelector('.say').outerHTML = say('Except one of you.'); words(two);
      await wait(2700); if (over) return;

      // Shot 3: nobody knows who
      lift = await bars(C.wine); if (over) return; two.remove();
      const three = shot('faces', `<div class="row">${LOOKS.map((l) => `<div>${maskSvg(l)}</div>`).join('')}</div>${say('Nobody knows who. Not even them.')}`);
      lift(); words(three);
      const m = [...three.querySelectorAll('.mask-svg')];
      m.forEach((e, i) => anim(e.parentNode, [{ transform: 'translateY(70vh)' }, { transform: `translateY(${i % 2 ? 14 : -10}px) rotate(${(i % 3 - 1) * 4}deg)` }], 560, { delay: i * 70 }));
      const glance = (i) => { const b = m[i].getBoundingClientRect(); m.forEach((e, k) => (k === i ? lookAt(e) : lookAt(e, b.left + b.width / 2, b.top + b.height / 2, 6))); fx('gaze'); };
      for (const i of [5, 1, 6]) { await wait(850); if (over) return; glance(i); }
      await wait(800); if (over) return;
      m.forEach((e) => lookAt(e)); fx('thud');
      await wait(900); if (over) return;

      // Shot 4: title
      lift = await bars(C.ink); if (over) return; three.remove();
      const four = shot('title', logo()); lift(); fx('title');
      four.querySelectorAll('.logo > *').forEach((e, i) => anim(e, [{ transform: `translateY(${i % 2 ? '-' : ''}90vh) rotate(${i % 2 ? 40 : -40}deg)` }, { transform: 'none' }], 620, { delay: i * 70 }));
      await wait(2500); end();
    };
  });
}

export const logo = () => `<h1 class="logo" aria-label="Odd Eye"><span class="logo-eye">${bigEye({ iris: C.mustard })}</span><span>D</span><span>D</span><em></em><span>E</span><span>Y</span><span>E</span></h1>`;
