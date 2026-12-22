// Ocha's "Pack your bag" in its own skin: tap wears into the gingham bag (max 12), each one flies
// in on an arc; a full bag spins like the drum and prints a bag-tag code (a demo code here).
import { $, $$, state, vibrate } from '../core.js';

const I = {
  tee: '<path d="M8 4 4 7l2 4 2-1v10h8V10l2 1 2-4-4-3c-1 2-2 2-4 2S9 6 8 4Z"/>',
  shirt: '<path d="M8 4 4 7l2 4 2-1v10h8V10l2 1 2-4-4-3-2 3-2-3Z"/><path d="M12 7v13"/>',
  jeans: '<path d="M7 3h10l1 18h-4l-2-11-2 11H6Z"/><path d="M7 6h10"/>',
  gown: '<path d="M9 3h6l-1 5 5 13H5l5-13Z"/>',
  shorts: '<path d="M6 6h12l1 10h-5l-2-5-2 5H5Z"/>',
  boxers: '<path d="M6 7h12v8h-4l-2-3-2 3H6Z"/><path d="M6 9h12"/>',
  bra: '<path d="M4 9c2 6 6 6 8 2 2 4 6 4 8-2M4 9h16"/>',
  socks: '<path d="M9 3h5v10l4 4-2 3-7-6Z"/>',
  cap: '<path d="M5 15a7 7 0 0 1 14 0Z"/><path d="M12 15h9"/>',
  sheet: '<rect x="4" y="5" width="16" height="14" rx="1"/><path d="M4 9h16"/>',
  towel: '<rect x="6" y="3" width="12" height="18" rx="1"/><path d="M6 16h12M6 18h12"/>',
  jacket: '<path d="M8 4 4 7v13h5V9M16 4l4 3v13h-5V9M8 4l4 3 4-3M12 7v13"/>',
  wrapper: '<path d="M4 6h16v12H4Z"/><path d="M4 10l16 4M4 14l16-4"/>',
};
const WEARS = [['Tee', 'tee'], ['Jeans', 'jeans'], ['Shirt', 'shirt'], ['Gown', 'gown'], ['Blouse', 'tee'], ['Shorts', 'shorts'], ['Boxers', 'boxers'], ['Pants', 'boxers'], ['Bra', 'bra'], ['Socks', 'socks'], ['Jersey', 'tee'], ['Wrapper', 'wrapper'], ['Jacket', 'jacket'], ['Cap', 'cap'], ['Bedsheet', 'sheet'], ['Towel', 'towel']];
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;

export default function ocha(ex, { gsap }) {
  const grid = $('#oc-wears', ex), bag = $('#oc-bag', ex), inside = $('#oc-in', ex), count = $('#oc-count', ex), done = $('#oc-done', ex), suds = $('#oc-suds', ex);
  grid.innerHTML = WEARS.map(([n, k]) => `<button type="button" class="oc-wear" data-k="${k}" aria-label="Add ${n}">${svg(k)}<span>${n}</span><i class="n">0</i></button>`).join('');
  let total = 0, spinning = false;
  const per = new Map();
  function add(btn, fromAuto) {
    if (spinning) return;
    if (total >= 12) { done.textContent = 'The bag is full. One bag carries up to 12.'; gsap?.fromTo(bag, { x: -6 }, { x: 0, duration: .5, ease: 'elastic.out(1,.3)' }); return; }
    total++; per.set(btn, (per.get(btn) || 0) + 1);
    const nEl = btn.querySelector('.n'); nEl.textContent = per.get(btn); btn.classList.add('has');
    count.textContent = `${total}/12`;
    const k = btn.dataset.k;
    const land = () => { const s = document.createElement('span'); s.innerHTML = svg(k); inside.append(s.firstChild); };
    if (gsap && state.tier > 0) {
      const a = btn.getBoundingClientRect(), b = bag.getBoundingClientRect();
      const fly = document.createElement('div'); fly.innerHTML = svg(k);
      Object.assign(fly.style, { position: 'fixed', left: a.left + a.width / 2 - 14 + 'px', top: a.top + 6 + 'px', width: '28px', height: '28px', color: '#142a6b', zIndex: 100, pointerEvents: 'none' });
      document.body.append(fly);
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + 20);
      gsap.timeline({ onComplete: () => { fly.remove(); land(); gsap.fromTo(bag, { scaleY: .92, scaleX: 1.05 }, { scaleY: 1, scaleX: 1, duration: .5, ease: 'elastic.out(1,.4)' }); } })
        .to(fly, { x: dx * .5, y: Math.min(dy, 0) - 70, rotate: 120, duration: .32, ease: 'power2.out' })
        .to(fly, { x: dx, y: dy, rotate: 260, scale: .6, duration: .34, ease: 'power2.in' });
      gsap.fromTo(nEl, { scale: 1.8 }, { scale: 1, duration: .4, ease: 'back.out(3)' });
    } else land();
    if (!fromAuto) vibrate(12);
    if (total === 12) setTimeout(spin, gsap ? 750 : 0);
  }
  function spin() {
    spinning = true;
    const code = `OCHA-${String(40 + Math.floor(Math.random() * 50)).padStart(4, '0')}`;
    if (!gsap || state.tier === 0) { done.textContent = `Bag full. Your tag would read ${code} (demo code).`; spinning = false; return; }
    for (let i = 0; i < 14; i++) { const b = document.createElement('i'); const r = 6 + Math.random() * 12; Object.assign(b.style, { width: r + 'px', height: r + 'px', left: Math.random() * 150 + 'px', top: 90 + Math.random() * 40 + 'px' }); suds.append(b); }
    const tl = gsap.timeline({ onComplete() { spinning = false; suds.innerHTML = ''; } });
    tl.to(inside, { rotate: 1080, duration: 2.2, ease: 'power2.inOut', transformOrigin: '50% 50%' })
      .to(bag, { rotate: 4, duration: .08, yoyo: true, repeat: 23, ease: 'none' }, 0)
      .to(suds.children, { y: () => -60 - Math.random() * 80, x: () => (Math.random() - .5) * 60, opacity: 0, scale: 1.6, stagger: .08, duration: 1.4, ease: 'power1.out' }, .2)
      .set(bag, { rotate: 0 })
      .call(() => { done.textContent = `Spun. Your bag tag would read ${code} (a demo code).`; }, null, '-=.2')
      .fromTo(done, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: .5 });
  }
  grid.addEventListener('click', e => { const b = e.target.closest('.oc-wear'); if (b) add(b); });
  // long-press / right-click empties the bag
  bag.addEventListener('click', () => { if (spinning || !total) return; total = 0; per.clear(); inside.innerHTML = ''; count.textContent = '0/12'; done.textContent = 'Bag emptied.'; $$('.oc-wear', ex).forEach(b => { b.classList.remove('has'); b.querySelector('.n').textContent = '0'; }); });
  bag.setAttribute('title', 'Tap the bag to empty it');
  if (!gsap || state.tier === 0) return;
  // headline blocks slide in like the real hero; three wears pack themselves
  gsap.from($$('.oc-h span, .oc-h2 span', ex), { xPercent: -30, opacity: 0, stagger: .12, duration: .9, scrollTrigger: { trigger: ex.querySelector('.oc-grid'), start: 'top 80%', once: true } });
  gsap.from($('.oc-big b', ex), { scale: .4, opacity: 0, duration: .9, ease: 'back.out(2.4)', scrollTrigger: { trigger: ex.querySelector('.oc-price'), start: 'top 80%', once: true } });
  gsap.from($('.oc-vs s', ex), { '--x': 0, opacity: 0, duration: .5, delay: .4, scrollTrigger: { trigger: ex.querySelector('.oc-price'), start: 'top 80%', once: true } });
  gsap.from($$('.oc-line i', ex), { y: -30, opacity: 0, stagger: .1, duration: .8, ease: 'bounce.out', scrollTrigger: { trigger: ex, start: 'top 75%', once: true } });
  window.ScrollTrigger.create({ trigger: bag, start: 'top 75%', once: true, onEnter: () => { const bs = $$('.oc-wear', ex); [0, 1, 3].forEach((i, k) => setTimeout(() => add(bs[i], true), 900 + k * 420)); } });
  gsap.from(ex.querySelector('.oc-phone'), { y: 80, rotate: -4, opacity: 0, duration: 1.2, scrollTrigger: { trigger: ex.querySelector('.oc-phone'), start: 'top 90%', once: true } });
}
