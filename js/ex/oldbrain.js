// Old Brain + Coin Kit: real renders from the repos. The face sheet is a 3×3 grid of the engine's
// parametric expressions; point at one and the camera pushes in on it. Coin covers fan out with scroll.
import { $, $$, state } from '../core.js';

const FACES = ['NEUTRAL', 'SHOCK', 'PANIC', 'SMUG', 'RAGE', 'SCHEMING', 'DEFEATED', 'DEADPAN', 'HYPE'];

export default function oldbrain(ex, { gsap }) {
  const box = $('#ob-faces', ex), label = $('#ob-face-label', ex);
  let auto = 0, timer = 0, user = false;
  const focus = i => {
    const c = i % 3, r = (i / 3) | 0;
    box.style.setProperty('--fx', `${c * 50}%`); box.style.setProperty('--fy', `${r * 50}%`);
    box.classList.add('zoom'); label.textContent = FACES[i];
  };
  const unfocus = () => { box.classList.remove('zoom'); label.textContent = 'POINT AT A FACE'; };
  const at = e => { const b = box.getBoundingClientRect(); const c = Math.min(2, Math.max(0, ((e.clientX - b.left) / b.width * 3) | 0)); const r = Math.min(2, Math.max(0, ((e.clientY - b.top) / b.height * 3) | 0)); return r * 3 + c; };
  box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { user = true; focus(at(e)); } });
  box.addEventListener('pointerleave', () => { if (user) unfocus(); });
  box.addEventListener('click', e => { user = true; clearInterval(timer); box.classList.contains('zoom') ? unfocus() : focus(at(e)); });
  unfocus();
  // an idle director cycles expressions while nobody touches it
  // lean: no idle director (each push-in is a 3x scale of a large image); tap still zooms, instantly
  if (state.tier >= 2) {
    const io = new IntersectionObserver(es => es.forEach(en => {
      clearInterval(timer);
      if (en.isIntersecting && !user) timer = setInterval(() => { if (user) return clearInterval(timer); focus(auto = (auto + 1) % 9); setTimeout(() => !user && unfocus(), 1300); }, 2200);
    }), { threshold: .4 });
    io.observe(box);
  }
  if (!gsap || state.tier === 0) return;

  const title = $('.ob-title', ex);
  gsap.from(title.childNodes.length ? title : title, { scale: 1.6, opacity: 0, rotate: -3, duration: .7, ease: 'back.out(2)', scrollTrigger: { trigger: title, start: 'top 85%', once: true }, delay: .6 });
  gsap.from($('.ob-title span', ex), { y: 30, opacity: 0, duration: .6, ease: 'back.out(2.4)', delay: .95, scrollTrigger: { trigger: title, start: 'top 85%', once: true } });
  gsap.from([$('.ob-phone', ex), box], { y: 60, opacity: 0, stagger: .12, duration: 1.1, scrollTrigger: { trigger: '.ob-grid', start: 'top 82%', once: true } });
  gsap.from($('.ob-qa', ex), { clipPath: 'inset(0 100% 0 0)', duration: 1.6, ease: 'power2.inOut', scrollTrigger: { trigger: $('.ob-qa', ex), start: 'top 88%', once: true } });

  // Coin Kit covers: a closed deck that fans open as you scroll through it
  const cards = $$('#coin-fan img', ex);
  const spread = state.tier <= 1 ? .75 : 1;
  const ang = [-21, -7, 7, 21], dx = [-62, -21, 21, 62];
  gsap.set(cards, { rotate: (i) => (i - 1.5) * 2, x: 0, y: 12, transformOrigin: '50% 110%' });
  gsap.to(cards, { rotate: i => ang[i] * spread, xPercent: i => dx[i] * spread, y: i => Math.abs(i - 1.5) * 14, ease: 'none', stagger: 0,
    scrollTrigger: { trigger: '.coin', start: 'top 85%', end: 'center 45%', scrub: .6 } });
  cards.forEach(c => {
    c.addEventListener('pointerenter', () => gsap.to(c, { y: '-=18', scale: 1.06, zIndex: 5, duration: .4, ease: 'back.out(2)' }));
    c.addEventListener('pointerleave', () => gsap.to(c, { y: '+=18', scale: 1, zIndex: 1, duration: .4 }));
  });
}
