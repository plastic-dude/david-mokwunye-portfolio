// Arrival (v4): the page is printed by the swarm. After the alien's face and its true name, every particle
// flies to the exact pixel where the hero's real type will sit (the logo, the chapter links, the kicker, the
// headline, the lede and the buttons, read from the live layout and drawn into the swarm's sampling canvas
// with their own fonts), and a print head sweeps down the screen, swapping the dots for the real DOM as it
// passes. Then the dots lift off the words and become Uranus' ring.
// Only on the animated tiers with a swarm (2 and 3) and the first visit of a session; lean phones keep their
// type-only opening, and reduced motion gets no opening at all (see index.html's head script).
import { $, $$, root } from './core.js';

const PRINT = ['.mark-name', '.mark svg', '.nav a', '.bar-actions .icon-btn', '.hero-k', '.ht-line', '.hero-lede', '.hero-cta .btn'];

/** draw the hero's text, at its real place and in its real face, into ctx (CSS pixel space) */
function drawPage(ctx, W, H) {
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const seen = new Set();
  for (const sel of PRINT) for (const el of $$(sel)) {
    if (seen.has(el)) continue; seen.add(el);
    const r = el.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > H) continue;
    if (el.matches('svg')) { ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.left + r.width / 2, r.top + r.height / 2, r.width * .33, 0, 6.283); ctx.stroke(); continue; }
    if (el.matches('.icon-btn')) { ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(r.left + r.width / 2, r.top + r.height / 2, r.width / 2 - 1, 0, 6.283); ctx.stroke(); continue; }
    if (el.matches('.btn')) { ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect?.(r.left + 1, r.top + 1, r.width - 2, r.height - 2, r.height / 2); ctx.stroke(); }
    words(ctx, el, H);
  }
}
function words(ctx, el, H) {
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const host = n.parentElement; if (!host || host.closest('.sr,[aria-hidden="true"]')) continue;
    const cs = getComputedStyle(host);
    if (cs.display === 'none') continue;
    const fs = parseFloat(cs.fontSize);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    try { ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing; } catch { /* older canvas */ }
    const up = cs.textTransform === 'uppercase';
    const outline = host.closest('.ht-2');
    const re = /\S+/g; let m;
    while ((m = re.exec(n.data))) {
      range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
      const rr = range.getClientRects()[0]; if (!rr || rr.top > H || rr.bottom < 0) continue;
      const w = up ? m[0].toUpperCase() : m[0];
      if (outline) { ctx.lineWidth = Math.max(2.2, fs * .028); ctx.strokeText(w, rr.left, rr.top + rr.height / 2); }
      else ctx.fillText(w, rr.left, rr.top + rr.height / 2);
    }
  }
}

/** sample the page into the swarm as the shape 'page' */
export function prepare(V) {
  if (!V?.ok || !V.paint || !V.swarm) return false;
  const k = Math.min(1, 1000 / Math.max(1, innerWidth));
  try { return V.paint('page', drawPage, k); } catch (err) { console.warn('arrival: could not sample the page', err); return false; }
}

/** the print head: the real page replaces the dots, top to bottom, as the beam passes */
export function print(gsap, done) {
  const els = $$('.bar, .hero-k, .hero-title, .hero-lede, .hero-cta');
  els.forEach(e => { e.style.clipPath = 'inset(0 0 100% 0)'; });
  root.classList.add('printing'); root.classList.remove('intro', 'intro-short');
  const beam = document.createElement('div'); beam.className = 'print-beam'; document.body.append(beam);
  const H = innerHeight, T = .95;
  const tl = gsap.timeline({ onComplete() { beam.remove(); els.forEach(e => { e.style.clipPath = ''; }); root.classList.remove('printing'); done?.(); } });
  tl.fromTo(beam, { y: -6, opacity: 1 }, { y: H + 6, duration: T, ease: 'power1.inOut' }, 0).to(beam, { opacity: 0, duration: .2 }, T - .1);
  els.forEach(e => {
    const r = e.getBoundingClientRect(), top = Math.max(0, r.top), bot = Math.min(H, r.bottom);
    const t0 = top / H * T, t1 = Math.max(t0 + .05, bot / H * T);
    tl.fromTo(e, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: t1 - t0, ease: 'none' }, t0);
  });
  tl.from('.hero-scroll, .rail', { opacity: 0, duration: .8 }, T * .6);
  return tl;
}
