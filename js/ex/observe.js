// The field log, on screen: a live readout of this visit plus every note taken so far.
import { el, state, store, SECRETS } from '../core.js';
import { entries, stats, subscribe, start, arrived, metres } from '../fieldlog.js';

export default function observe(node) {
  start(); // a deep link can arrive here before the extras do
  const gsap = window.gsap, anim = gsap && state.tier >= 2 && !state.reducedMotion;
  const cell = (k) => { const v = el('b', { text: '—' }); return [el('div', { class: 'obs-stat' }, v, el('span', { text: k })), v]; };
  const [cT, vT] = cell('here'), [cM, vM] = cell('scrolled'), [cC, vC] = cell('chapters seen'), [cS, vS] = cell('secrets');
  const strip = el('div', { class: 'obs-strip' }, cT, cM, cC, cS);
  const list = el('ol', { class: 'obs-list' });
  node.append(strip, list);
  let vis = false, tick = 0;
  const t0 = arrived;
  const stamp = t => { const s = Math.max(0, Math.round((t - t0) / 1000)); return `+${String(s / 60 | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  // rows are built off-DOM and the log is pinned to its newest line once per frame, never per row
  let pin = 0;
  const pinEnd = () => { if (!pin) pin = requestAnimationFrame(() => { pin = 0; list.scrollTop = list.scrollHeight; }); };
  const make = e => el('li', { class: 'obs-li' + (e.kind ? ' k-' + e.kind : '') }, el('time', { text: stamp(e.t) }), el('span', { text: e.text }));
  const frag = document.createDocumentFragment(); entries.forEach(e => frag.append(make(e))); list.append(frag); pinEnd();
  subscribe(e => {
    const li = make(e); list.append(li);
    while (list.children.length > 70) list.firstChild.remove();
    if (anim && vis) gsap.from(li, { opacity: 0, x: -14, duration: .5, ease: 'power3.out' });
    pinEnd();
  });

  // the strip ticks once a second, and only while it is on screen
  const paint = () => {
    const s = Math.round((Date.now() - t0) / 1000);
    vT.textContent = s < 60 ? `${s} s` : `${s / 60 | 0} min ${String(s % 60).padStart(2, '0')} s`;
    const m = metres(stats.px); vM.textContent = m < 10 ? `${m.toFixed(1)} m` : `${Math.round(m)} m`;
    vC.textContent = `${stats.seen.size}/${stats.chapters || '?'}`;
    vS.textContent = `${store.get('secrets', []).length}/${Object.keys(SECRETS).length}`;
  };
  paint();
  new IntersectionObserver(es => { vis = es[es.length - 1].isIntersecting; clearInterval(tick); if (vis) { paint(); tick = setInterval(paint, 1000); } }).observe(node);
}
