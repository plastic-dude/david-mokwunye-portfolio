// The field log: what this tab can honestly see of its reader, written as an alien's notes.
// Everything here comes from events every page already receives (scroll, visibility, resize,
// IntersectionObserver). It lives in this array and nowhere else: no storage, no network.
import { $$, state, on, onScroll } from './core.js';

export const entries = [];
export const stats = { px: 0, peak: 0, seen: new Set(), presses: 0, secrets: 0, chapters: 0 };
const subs = new Set();
export const subscribe = fn => { subs.add(fn); return () => subs.delete(fn); };
export const arrived = Math.round(performance.timeOrigin || Date.now());

const MAX = 70;
export function note(text, kind = '', at = Date.now()) {
  const e = { t: at, text, kind };
  entries.push(e);
  if (entries.length > MAX) entries.splice(3, 1); // keep the arrival lines, shed the oldest after them
  subs.forEach(fn => fn(e));
}

const clock = d => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
// CSS pixels are defined as 1/96 inch, so a scroll distance converts to (CSS) metres exactly
export const metres = px => px / 96 * .0254;

let started = false;
export function start() {
  if (started) return; started = true;
  const lag = new Date(arrived).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' });
  note(`Specimen arrived at ${clock(arrived)} on its own clock (${lag} in Uturu).`, 'arrive', arrived);
  note(`Vessel: ${innerWidth}×${innerHeight} window, ${state.touch ? 'steered by touch' : 'steered by a pointer'}${navigator.hardwareConcurrency ? `, ${navigator.hardwareConcurrency} logical cores` : ''}. Its language: ${navigator.language || 'undeclared'}.`, 'arrive', arrived);
  note(`Quality tier ${state.tier} chosen: ${state.tierReason || 'defaults'}.`, 'arrive', arrived);
  if (state.reducedMotion) note('It asked its device for less motion. I keep my stars still for it.', 'arrive', arrived);
  if (matchMedia('(prefers-color-scheme: light)').matches) note('Its device prefers light mode. Up here it is always night.', 'arrive', arrived);

  // chapters: the one that straddles the middle of the screen is "here"
  const names = new Map();
  $$('.chapter').forEach(c => names.set(c, `${c.dataset.tx || ''} · ${(c.querySelector('.ch-no span:last-child')?.textContent || c.id).trim()}`));
  let cur = null, since = 0;
  const leave = () => { if (cur && performance.now() - since > 20000) note(`Lingered ${Math.round((performance.now() - since) / 1000)} s in ${names.get(cur)}.`, 'dwell'); };
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting || e.target === cur) return;
    leave(); cur = e.target; since = performance.now();
    if (!stats.seen.has(cur)) { stats.seen.add(cur); note(`Entered ${names.get(cur)}.`, 'move'); }
  }), { rootMargin: '-50% 0px -50% 0px' });
  names.forEach((_, c) => io.observe(c));
  stats.chapters = names.size;

  // distance and the fastest fling, in screens per second
  let milestone = 10, lastPeakNote = 0, still = 0, asleep = false, vh = innerHeight;
  addEventListener('resize', () => { vh = innerHeight; }, { passive: true });
  onScroll((y, dy, dt) => {
    if (Math.abs(dy) > vh * 1.5) { poke(); return; } // a jump (link, rewind), not a scroll
    stats.px += Math.abs(dy);
    const m = metres(stats.px);
    if (m >= milestone) { note(`Scrolled ${milestone} metres of field notes (CSS metres, the honest kind).`, 'move'); milestone += milestone < 40 ? 10 : 25; }
    const sps = Math.abs(dy) / dt * 1000 / vh;
    if (sps > stats.peak) { stats.peak = sps; if (sps > 3 && performance.now() - lastPeakNote > 15000) { lastPeakNote = performance.now(); note(`Fastest fling so far: ${sps.toFixed(1)} screens per second. Skimming, specimen?`, 'move'); } }
    poke();
  });
  // stillness
  const poke = () => { still = performance.now(); if (asleep) { asleep = false; note('Moved again.'); } };
  addEventListener('pointerdown', () => { stats.presses++; poke(); }, { passive: true });
  addEventListener('keydown', poke, { passive: true });
  setInterval(() => { if (!asleep && !document.hidden && performance.now() - still > 30000) { asleep = true; note('Went still for 30 s. The bean on the scroll rail is fast asleep.'); } }, 5000);
  still = performance.now();

  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = performance.now(); note('Looked away: this tab went into the background.'); }
    else if (hiddenAt) note(`Came back after ${Math.round((performance.now() - hiddenAt) / 1000)} s.`);
  });
  let rz = 0, lastW = innerWidth, lastH = innerHeight;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => {
    const turned = (lastW > lastH) !== (innerWidth > innerHeight);
    if (Math.abs(innerWidth - lastW) > 40 || turned) note(turned ? `Turned the vessel: now ${innerWidth}×${innerHeight}.` : `Resized the window to ${innerWidth}×${innerHeight}.`);
    lastW = innerWidth; lastH = innerHeight;
  }, 600); }, { passive: true });
  document.addEventListener('copy', () => note('Copied some text. I did not look at what. Take it, it is yours.'));
  addEventListener('beforeprint', () => note('Printed the dossier. Paper: a human classic.'));
  on('secret', id => { stats.secrets++; note(`Found a secret (${id}).`, 'secret'); });
  on('commentary', onOff => note(onOff ? 'Switched on the director\'s commentary. A builder, then.' : 'Switched the commentary off.'));
  on('sky', msg => note(msg));
}
