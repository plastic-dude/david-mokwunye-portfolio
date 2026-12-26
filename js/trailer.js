// The site films itself. `action` (typed anywhere), `trailer` in the terminal, or #trailer rolls a
// one-minute autopilot cut of the page, shot by Shotcraft's rules: every scene opens on a slate
// (scene = its TX number, take = your visit), then a shot size from the house ladder (EWS → WS → MS →
// MCU → CU), solved to a scale on the chapter's hero the way Shotcraft solves size to camera distance,
// a slow push-in on the hold, and a dolly down through the scene. Size steps never jump more than two
// rungs between cuts (no jarring cuts), and an establishing shot opens and closes the film.
// Any wheel, touch, key (cut, Esc, anything) or press stops it at once. Reduced motion and the still
// tier: not rolled, said politely.
import { $, $$, state, store, toast, secret, emit } from './core.js';

// shot ladder: name → how much of the frame the hero fills, as a scale on it
const SIZES = { EWS: .78, WS: .9, MS: 1, MCU: 1.14, CU: 1.3 };
const PLAN = ['EWS', 'MS', 'MCU', 'WS', 'CU', 'MS', 'MCU', 'WS', 'CU', 'MS', 'EWS'];
let live = null;

export function roll() {
  if (live) { stop('Cut. The trailer was already rolling.'); return; }
  if (state.tier === 0 || state.reducedMotion || !window.gsap) {
    toast('The trailer is a moving picture, and this vessel asked for stillness. Scroll at your own pace: every scene is here.');
    return;
  }
  secret('trailer');
  const gsap = window.gsap;
  const scenes = [$('#top'), ...$$('main > .chapter')].filter(n => n && !n.hidden && n.offsetParent !== null);
  const take = store.get('visits', 1);
  const per = Math.max(4.2, Math.min(6.5, 58 / scenes.length)); // about a minute, whatever the cut
  const bars = Object.assign(document.createElement('div'), { className: 'tr-bars', innerHTML: '<span class="tr-rec"><b></b>REC · AUTOPILOT</span><span class="tr-hint">scroll, tap or press any key to cut</span>' });
  bars.setAttribute('aria-hidden', 'true');
  const slate = Object.assign(document.createElement('div'), { className: 'tr-slate' });
  slate.setAttribute('aria-hidden', 'true');
  document.body.append(bars, slate);
  requestAnimationFrame(() => bars.classList.add('on'));
  const y = { v: scrollY }; const goY = () => window.scrollTo(0, y.v);
  const tl = gsap.timeline({ onComplete: () => stop('That is a wrap. Take ' + take + ' is in the can.') });
  const touched = [];
  scenes.forEach((sc, i) => {
    const hero = sc.querySelector('.hero-inner, .ch-head, .contact-h, .obs') || sc.firstElementChild;
    const size = i === scenes.length - 1 ? 'EWS' : PLAN[i % PLAN.length];
    const tx = sc.dataset.tx || 'TX-00', name = sc.querySelector('.ch-no span:last-child')?.textContent || (i ? sc.id : 'The landing');
    const at = i * per;
    // slate in, cut under it, slate out
    tl.call(() => {
      slate.innerHTML = `<div class="sl"><span>SCENE</span>${tx}<b>${name}</b><span>TAKE</span>${String(take).padStart(2, '0')}<br><span>SHOT</span>${size} · ${Math.round(24 + i * 4)} mm<br><span>DIR</span>MOKDAVONY</div>`;
      emit('sfx', { k: 'slate' });
    }, null, at)
      .fromTo(slate, { opacity: 0 }, { opacity: 1, duration: .12, ease: 'none' }, at)
      .call(() => { y.v = sc.getBoundingClientRect().top + scrollY - (i ? 70 : 0); goY(); }, null, at + .45)
      .to(slate, { opacity: 0, duration: .18, ease: 'none' }, at + .75);
    if (hero) {
      touched.push(hero);
      // the shot: open at its size, then a slow push-in over the hold (camera creeps toward the subject).
      // It drives the CSS `scale` property, which composes with the transforms the page's own
      // scroll scenes already put on these heroes instead of overwriting them.
      const k = { s: SIZES[size] };
      tl.fromTo(k, { s: SIZES[size] }, { s: SIZES[size] * 1.06, duration: per - 1, ease: 'sine.inOut', onUpdate: () => { hero.style.scale = k.s.toFixed(4); } }, at + .45)
        .call(() => { hero.style.scale = ''; }, null, at + per - .05);
    }
    // the dolly: after the hold, drift down into the scene by up to half a screen
    tl.to(y, { v: () => y.v + Math.min(innerHeight * .5, Math.max(0, sc.offsetHeight - innerHeight)), duration: per - 2.2, ease: 'power1.inOut', onUpdate: goY }, at + 1.9);
  });
  const halt = e => { if (e?.type === 'keydown' && e.repeat) return; stop('Cut. You have the camera back.'); };
  const opts = { passive: true, capture: true };
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, halt, opts));
  live = { tl, bars, slate, touched, halt, opts };
  toast('Rolling. Scroll, tap or press any key to cut.', 2400);
}

export function stop(msg) {
  if (!live) return false;
  const { tl, bars, slate, touched, halt, opts } = live; live = null;
  tl.kill();
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => removeEventListener(t, halt, opts));
  touched.forEach(h => { h.style.scale = ''; });
  slate.remove(); bars.classList.remove('on'); setTimeout(() => bars.remove(), 800);
  if (msg) toast(msg, 2200);
  return true;
}
export const rolling = () => !!live;
