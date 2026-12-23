// Mission log: the galaxy's repositories by the month each was opened, then every byte of their
// code as one spectrum. Data is baked (wave-data.js), so the page makes no request for it.
import { el, state } from '../core.js';
import { THEMES } from '../data.js';
import { MISSION, SPECTRUM } from '../wave-data.js';

// GitHub's own linguist colours, so the bar reads like the repos' language bars
const LC = { TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572a5', CSS: '#663399', HTML: '#e34c26', Astro: '#ff5a03', PLpgSQL: '#336790', Shell: '#89e051', HLSL: '#aace60', Dockerfile: '#384d54', Mako: '#7e858d' };
const MONTH = { '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr', '05': 'May', '06': 'Jun', '07': 'Jul', '08': 'Aug', '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec' };
const LONG = { '07': 'July', '08': 'August', '09': 'September', '10': 'October', '11': 'November', '12': 'December' };
const fmtB = b => b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : b >= 1e3 ? `${Math.round(b / 1e3)} KB` : `${b} B`;

export default function mission(node) {
  const gsap = window.gsap, anim = gsap && state.tier > 0 && !state.reducedMotion;
  const months = new Map();
  MISSION.forEach(r => { const k = r.day.slice(0, 7); if (!months.has(k)) months.set(k, []); months.get(k).push(r); });
  const keys = [...months.keys()].sort();
  const max = Math.max(...keys.map(k => months.get(k).length));

  // ---- timeline: one column per month, one cell per repository (public cells glow) ----
  const tl = el('div', { class: 'ms-tl', role: 'group', 'aria-label': 'Repositories opened per month' });
  const readout = el('div', { class: 'readout ms-read', 'aria-live': 'polite' });
  const cols = keys.map(k => {
    const list = months.get(k), mm = k.slice(5);
    const stack = el('span', { class: 'ms-stack', 'aria-hidden': 'true' });
    list.forEach(r => stack.append(el('i', { class: 'ms-cell' + (r.p ? '' : ' pub'), style: `--c:${THEMES[r.t]?.c || '#9fe3dc'}` })));
    const btn = el('button', { class: 'ms-col', type: 'button', 'aria-pressed': 'false', 'aria-label': `${LONG[mm] || MONTH[mm]} ${k.slice(0, 4)}: ${list.length} repositories, ${list.filter(r => !r.p).length} public` },
      el('b', { class: 'ms-n', text: String(list.length) }), stack, el('span', { class: 'ms-m', text: MONTH[mm] }));
    btn.style.setProperty('--h', (list.length / max).toFixed(3));
    btn.addEventListener('click', () => show(k, btn));
    tl.append(btn);
    return btn;
  });
  function show(k, btn) {
    cols.forEach(c => c.setAttribute('aria-pressed', String(c === btn)));
    const list = months.get(k), mm = k.slice(5);
    readout.textContent = '';
    readout.append(el('b', { text: `${LONG[mm]} ${k.slice(0, 4)} · ${list.length} opened` }), ' ');
    list.forEach((r, i) => {
      if (i) readout.append(' · ');
      readout.append(r.u ? el('a', { href: r.u, rel: 'noopener', text: r.n }) : el('span', { class: 'ms-sealed', title: r.d, text: r.n }));
    });
    readout.append(el('span', { class: 'ms-key', text: ' · linked names are public; the rest are sealed.' }));
    if (anim) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
  }
  const big = keys.reduce((a, k) => months.get(k).length > months.get(a).length ? k : a, keys[0]);
  readout.textContent = `Tap a month. ${LONG[big.slice(5)]} was the big bang: ${months.get(big).length} repositories in a single month.`;

  // ---- spectrum: every byte, by language ----
  const total = SPECTRUM.reduce((s, [, b]) => s + b, 0);
  const bar = el('div', { class: 'ms-bar', role: 'img', 'aria-label': 'Language spectrum: ' + SPECTRUM.slice(0, 6).map(([l, b]) => `${l} ${(b / total * 100).toFixed(1)}%`).join(', ') });
  const chips = el('div', { class: 'ms-chips' });
  const primary = l => MISSION.filter(r => r.l === l).length;
  const segs = SPECTRUM.map(([l, b]) => {
    const pct = b / total * 100;
    const seg = el('i', { class: 'ms-seg', style: `flex:${b} 0 0;--c:${LC[l] || '#9fe3dc'}` });
    bar.append(seg);
    if (pct >= .3) {
      const chip = el('button', { class: 'ms-chip', type: 'button', style: `--c:${LC[l] || '#9fe3dc'}` }, el('i', { 'aria-hidden': 'true' }), `${l} ${pct < 1 ? pct.toFixed(2) : pct.toFixed(1)}%`);
      const on = () => { bar.classList.add('focus'); segs.forEach(s => s.seg.classList.toggle('on', s.seg === seg)); spec.textContent = `${l}: ${fmtB(b)} of code, ${pct.toFixed(1)}% of everything here; the main language of ${primary(l)} ${primary(l) === 1 ? 'repository' : 'repositories'}.`; };
      chip.addEventListener('click', on); chip.addEventListener('pointerenter', on); chip.addEventListener('focus', on);
      chip.addEventListener('pointerleave', () => bar.classList.remove('focus'));
      chips.append(chip);
    }
    return { seg, l, b };
  });
  const spec = el('p', { class: 'ms-spec', 'aria-live': 'polite', text: `${fmtB(total)} of code across ${MISSION.length} repositories. ${SPECTRUM[0][0]} is the native tongue up here.` });

  node.append(el('div', { class: 'ms-wrap' }, tl, readout), el('div', { class: 'ms-spectrum' }, el('p', { class: 'toy-title ms-t', text: 'Language spectrum' }), bar, chips, spec));

  // ---- entrance: the months rise like a skyline, then the spectrum fills left to right ----
  // CSS transitions with a per-cell delay: the stagger costs one class change, not 60 tweens
  if (!anim) return;
  tl.querySelectorAll('.ms-cell').forEach((c, i) => c.style.setProperty('--i', i));
  [...bar.children].forEach((c, i) => c.style.setProperty('--i', i));
  node.classList.add('ms-pre');
  const go = () => {
    node.classList.add('ms-go');
    if (state.tier >= 2) gsap.from(tl.querySelectorAll('.ms-n'), { textContent: 0, duration: .9, ease: 'power2.out', snap: { textContent: 1 }, stagger: .06 });
  };
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); requestAnimationFrame(() => requestAnimationFrame(go)); } }, { rootMargin: '0px 0px -15% 0px' });
  io.observe(node);
}
