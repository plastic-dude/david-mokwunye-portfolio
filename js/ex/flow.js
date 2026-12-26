// Flow Arena trailer. Three real captures of the live game (title → element select → a round),
// cut together as a scroll-driven trailer: Ken Burns on each plate, the game's own UI layered in
// HTML (logo, element cards, HUD), the round timer and health bars running with the scroll.
// v4.1: the plates are v3.2.8 captures that carry the game's own UI, so .fa-v3 hides the HTML layers
// (the PLAY pill stays as an invisible link over the painted one).
// Lean tier: the same cut plays on its own as a loop, no pinning.
import { $, $$, state } from '../core.js';

export default function flow(ex, { gsap, ST }) {
  const fa = $('#fa', ex), cap = $('#fa-cap', ex), time = $('#fa-time', ex), hp1 = $('#fa-hp1', ex), hp2 = $('#fa-hp2', ex);
  const [s1, s2, s3] = $$('.fa-shot', ex), ui1 = $('.fa-ui-1', ex), ui2 = $('.fa-ui-2', ex), ui3 = $('.fa-ui-3', ex);
  // element select is a real toggle, like the game's
  const els = $$('.fa-el', ex);
  els.forEach(b => b.addEventListener('click', () => { els.forEach(x => x.setAttribute('aria-pressed', String(x === b))); gsap?.fromTo(b, { scale: .96 }, { scale: 1, duration: .5, ease: 'back.out(3)' }); }));
  // ability buttons flash a cooldown on keypress while the round is on screen
  const abil = $$('.fa-abil span', ex); const keyMap = { q: 1, ' ': 2, e: 3, f: 4 };
  let roundVisible = false;
  addEventListener('keydown', e => { if (!roundVisible || e.target.closest?.('input,textarea')) return; const i = keyMap[e.key.toLowerCase()]; if (i != null) { abil[i].classList.remove('cd'); void abil[i].offsetWidth; abil[i].classList.add('cd'); } });
  fa.addEventListener('pointerdown', () => { if (roundVisible) { abil[0].classList.remove('cd'); void abil[0].offsetWidth; abil[0].classList.add('cd'); } });
  if (!gsap || state.tier === 0) { [s1, s2].forEach(s => s.style.opacity = 0); s3.style.opacity = 1; ui1.style.opacity = 0; ui3.style.opacity = 1; return; }

  const caption = (n, t) => () => { cap.innerHTML = `<span>${n}</span> ${t}`; };
  const clock = { t: 90, a: 1, b: 1 };
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  tl.call(caption('01', 'Title screen · v3.2.8'))
    .fromTo(s1, { scale: 1.14 }, { scale: 1, duration: 3 }, 0)
    .from($$('.fa-logo span', ex), { xPercent: -60, opacity: 0, stagger: .2, duration: .8, ease: 'expo.out' }, 0)
    .from($('.fa-tag', ex), { opacity: 0, letterSpacing: '1em', duration: .9, ease: 'expo.out' }, .3)
    .from($('.fa-play', ex), { scale: 0, opacity: 0, duration: .7, ease: 'back.out(2.5)' }, .6)
    // cut 2
    .to(ui1, { opacity: 0, x: -40, duration: .4 }, 2.6)
    .call(caption('02', 'Choose your rival: twelve fighters'), null, 2.8)
    .fromTo(s2, { opacity: 0, scale: 1.2 }, { opacity: 1, scale: 1, duration: 3, ease: 'power2.out' }, 2.6)
    .to(ui2, { opacity: 1, duration: .3 }, 2.9)
    .from($('.fa-choose', ex), { y: -20, opacity: 0, duration: .6, ease: 'expo.out' }, 3)
    .from(els[0], { xPercent: -120, opacity: 0, duration: .8, ease: 'expo.out' }, 3.1)
    .from(els[1], { xPercent: 120, opacity: 0, duration: .8, ease: 'expo.out' }, 3.25)
    // cut 3: flash to the round
    .to(ui2, { opacity: 0, duration: .3 }, 5.4)
    .call(caption('03', 'Round 1 · Goro vs Homura'), null, 5.6)
    .fromTo(fa, { '--flash': 0 }, { '--flash': 1, duration: .1, yoyo: true, repeat: 1 }, 5.5)
    .fromTo(s3, { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1.04, duration: 3.4, ease: 'power2.out' }, 5.5)
    .to(ui3, { opacity: 1, duration: .2 }, 5.7)
    .from($('.fa-hud', ex), { yPercent: -160, duration: .7, ease: 'expo.out' }, 5.7)
    .from(abil, { y: 60, opacity: 0, stagger: .06, duration: .6, ease: 'back.out(2)' }, 5.9)
    .to(clock, { t: 71, a: .62, b: .38, duration: 3, onUpdate: () => { const v = Math.ceil(clock.t); if (time.textContent != v) time.textContent = v; hp1.style.transform = `scaleX(${clock.a})`; hp2.style.transform = `scaleX(${clock.b})`; } }, 6)
    .call(() => { roundVisible = true; }, null, 6.2);

  if (state.tier >= 2) {
    // pinned, scroll-driven cut
    tl.pause();
    const st = ST.create({ trigger: fa, start: 'center center', end: () => '+=' + Math.round(innerHeight * (innerWidth < 700 ? 1.6 : 2.2)), pin: fa, pinSpacing: true, anticipatePin: 1, scrub: .7, animation: tl, refreshPriority: 1,
      onLeave: () => { roundVisible = true; }, onEnterBack: () => { roundVisible = true; } });
    // this pin is created after every trigger below it on the page; measured first, its spacer is
    // counted in their positions (otherwise the chapter words and reveals below fire a pin-length early)
    void st; ST.sort();
  } else {
    // lean: let the trailer run on its own once it is on screen, then loop the round
    tl.pause();
    ST.create({ trigger: fa, start: 'top 70%', once: true, onEnter: () => tl.play() });
  }

  // roster: the turnaround sheets slide past as the page scrolls
  const track = $('.fa-roster-track', ex), roster = $('#fa-roster', ex);
  gsap.to(track, { x: () => -(track.scrollWidth - roster.clientWidth), ease: 'none', scrollTrigger: { trigger: roster, start: 'top 95%', end: 'bottom 5%', scrub: .6, invalidateOnRefresh: true } });
}
