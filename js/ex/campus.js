// Campus Market street, in the product's skin: numbered stalls on Gate Row, "TO LET" stamps,
// one stall with its shutter up, a keke running the road, and a stamped order slip.
import { $, $$, state } from '../core.js';

// Services Row as the live site showed it in Dec 2026: 6 plots, No. 1 rented by Ocha, rent ₦3k/mo.
const STALLS = Array.from({ length: 6 }, (_, i) => i === 0 ? { no: 1, name: 'Ocha', open: true, item: 'Wash & fold · 1 bag (12 wears)', price: '₦3,500' } : { no: i + 1 });

export default function campus(ex, { gsap }) {
  const wrap = $('#cm-stalls', ex), slip = $('#cm-slip', ex), keke = $('#cm-keke', ex);
  wrap.innerHTML = STALLS.map(s => s.open
    ? `<button type="button" class="cm-stall open" data-no="${s.no}" aria-label="Stall ${s.no}, ${s.name}, shutters up. Tap to tick an item."><span class="no">No. ${s.no} <b>FRONT</b></span><span class="nm">${s.name}</span><span class="up">● UP</span><span class="cm-shutter"></span></button>`
    : `<div class="cm-stall"><span class="no">No. ${s.no}</span><span class="nm">YOUR NAME HERE</span><span class="rent">₦3k/mo</span><span class="let">TO LET</span></div>`).join('');
  let n = 41;
  const open = $('.cm-stall.open', wrap), shutter = $('.cm-shutter', open);
  open.addEventListener('click', () => {
    n++; const s = STALLS[0];
    $('#cm-slip-no', ex).textContent = `CM-${String(n).padStart(4, '0')}`;
    $('#cm-slip-body', ex).innerHTML = `Stall ${s.no} · Services Row · ${s.name}<br>☑ ${s.item} · <b>${s.price}</b>`;
    slip.hidden = false;
    if (gsap && state.tier > 0) {
      gsap.fromTo(slip, { clipPath: 'inset(0 0 100% 0)', y: -10 }, { clipPath: 'inset(0 0 0% 0)', y: 0, duration: .9, ease: 'power2.out', clearProps: 'clipPath' });
      gsap.fromTo($('.cm-stampmark', ex), { scale: 2.4, opacity: 0, rotate: -30 }, { scale: 1, opacity: .85, rotate: -12, duration: .35, delay: .8, ease: 'power4.in' });
    }
  });
  if (!gsap || state.tier === 0) { shutter.style.transform = 'scaleY(0)'; return; }

  // headline shutters down onto the street, letters bounce like stamped signage
  const h = $('.cm-h', ex);
  gsap.from(h.children, { yPercent: -110, opacity: 0, stagger: .15, duration: 1, ease: 'bounce.out', scrollTrigger: { trigger: h, start: 'top 85%', once: true } });
  gsap.from($$('.cm-stall', ex), { y: 24, opacity: 0, stagger: { each: .04, from: 'random' }, duration: .7, ease: 'back.out(1.8)', scrollTrigger: { trigger: wrap, start: 'top 85%', once: true } });
  gsap.from($$('.cm-stall .let', ex), { scale: 2.2, opacity: 0, stagger: .05, duration: .3, ease: 'power4.in', delay: .5, scrollTrigger: { trigger: wrap, start: 'top 85%', once: true } });
  gsap.to(shutter, { scaleY: 0, duration: 1.4, ease: 'steps(9)', delay: 1.1, scrollTrigger: { trigger: wrap, start: 'top 80%', once: true } });
  // the keke runs Gate Row while it is on screen
  const road = $('.cm-road', ex);
  const drive = gsap.fromTo(keke, { x: -40 }, { x: () => road.clientWidth + 40, duration: state.tier <= 1 ? 7 : 5.5, ease: 'none', repeat: -1, repeatDelay: 1.2, paused: true });
  const bump = gsap.to(keke, { y: -1.5, duration: .12, yoyo: true, repeat: -1, ease: 'sine.inOut', paused: true });
  window.ScrollTrigger.create({ trigger: road, start: 'top bottom', end: 'bottom top', onToggle: s => { if (s.isActive) { drive.play(); bump.play(); } else { drive.pause(); bump.pause(); } } });
  gsap.from('.cm-phone', { y: 80, rotate: 4, opacity: 0, duration: 1.2, scrollTrigger: { trigger: ex.querySelector('.cm-phone'), start: 'top 90%', once: true } });
}
