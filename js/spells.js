// Words the page knows, a keyboard sheet, and g-then-letter jumps. Loaded the first time one is used.
// jollof → steam rises · uturu → the floor turns laterite · action → the slate snaps
// cut → a whip pan that really cuts to the next chapter · ? → the keyboard sheet
// action also rolls the trailer (trailer.js) · twos → the page animates on twos (wonder.js)
import { $$, state, store, toast, vibrate, secret } from './core.js';

const gsap = () => (state.reducedMotion ? null : window.gsap);
const layer = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); d.innerHTML = html; document.body.append(d); return d; };

export function cast(word) {
  secret('spell');
  ({ jollof, uturu, action, cut, twos })[word]?.();
}

function jollof() {
  toast('Jollof detected. Goliath would file the 1200 under food.');
  const g = gsap(); if (!g) return;
  const host = layer('spell-steam', Array.from({ length: 7 }, (_, i) => `<svg viewBox="0 0 40 160" style="left:${18 + i * 10}%"><path d="M20 158C4 130 36 104 20 78S4 30 20 4" fill="none" stroke="rgba(255,250,240,.75)" stroke-width="5" stroke-linecap="round"/></svg>`).join(''));
  const ws = host.querySelectorAll('svg');
  g.fromTo(ws, { y: 80, opacity: 0, scaleY: .6 }, { y: -innerHeight * .55, opacity: .9, scaleY: 1.3, duration: 2.6, stagger: .14, ease: 'sine.out' });
  g.to(ws, { x: i => (i % 2 ? 26 : -26), duration: 1.2, yoyo: true, repeat: 2, ease: 'sine.inOut', stagger: .1 });
  g.to(ws, { opacity: 0, duration: .9, delay: 2.2, stagger: .1, onComplete: () => host.remove() });
}

function uturu() {
  toast('Uturu, Abia State: laterite red, the colour of Goliath\'s needle. Field station located.');
  const host = layer('spell-laterite');
  requestAnimationFrame(() => host.classList.add('on'));
  setTimeout(() => { host.classList.remove('on'); setTimeout(() => host.remove(), 1400); }, 6500);
}

function action() {
  const take = store.get('visits', 1);
  const host = layer('spell-slate', `<svg viewBox="0 0 200 150" width="220" height="165"><g class="sl-arm"><rect x="10" y="20" width="180" height="24" rx="3" fill="#111"/><path d="M22 20l20 24M58 20l20 24M94 20l20 24M130 20l20 24M166 20l20 24" stroke="#f2f2f2" stroke-width="10"/></g><rect x="10" y="46" width="180" height="98" rx="4" fill="#141414" stroke="#f2f2f2" stroke-width="2"/><path d="M10 78h180M10 110h180M100 78v66" stroke="#f2f2f2" stroke-width="1.5"/><text x="20" y="68" fill="#f2f2f2" font-family="monospace" font-size="11">FIELD NOTES FROM URANUS</text><text x="20" y="100" fill="#f2f2f2" font-family="monospace" font-size="12">SCENE TX</text><text x="110" y="100" fill="#f2f2f2" font-family="monospace" font-size="12">TAKE ${String(take).padStart(2, '0')}</text><text x="20" y="134" fill="#c6ff3d" font-family="monospace" font-size="12">DIR · MOKDAVONY</text><text x="110" y="134" fill="#f2f2f2" font-family="monospace" font-size="12">24 FPS</text></svg>`);
  const g = gsap(), arm = host.querySelector('.sl-arm');
  const film = () => import('./trailer.js').then(m => m.roll());
  if (!g) { setTimeout(() => host.remove(), 1400); toast(`Action. Take ${take}.`); setTimeout(film, 1500); return; }
  g.timeline({ onComplete: () => { host.remove(); film(); } })
    .fromTo(host, { y: 40, opacity: 0, scale: .9 }, { y: 0, opacity: 1, scale: 1, duration: .35, ease: 'back.out(2)' })
    .fromTo(arm, { rotation: -24, svgOrigin: '14 44' }, { rotation: -24, duration: .25 })
    .to(arm, { rotation: 0, svgOrigin: '14 44', duration: .09, ease: 'power4.in', onComplete: () => vibrate(25) })
    .to(host, { x: 3, duration: .04, yoyo: true, repeat: 3 })
    .to(host, { opacity: 0, y: -30, duration: .4, delay: .7 });
}

function twos() {
  if (state.tier < 2 || state.reducedMotion) { toast('On twos: every drawing held for two frames. This vessel already runs lean, so it stays as it is.'); return; }
  import('./wonder.js').then(m => m.toggleTwos());
}

async function cut() {
  // a cut during the trailer ends the take (any key already did; this makes sure)
  if ((await import('./trailer.js')).stop('Cut.')) return;
  const chapters = $$('.chapter').filter(c => !c.hidden && c.offsetParent !== null);
  const next = chapters.find(c => c.getBoundingClientRect().top > 12) || chapters[0];
  const go = () => { next.scrollIntoView({ behavior: 'instant', block: 'start' }); };
  const name = next.querySelector('.ch-no span:last-child')?.textContent || next.id;
  const g = gsap();
  if (!g) { go(); toast(`Cut to: ${name}.`); return; }
  // a whip pan: streaks sweep across, the page jumps while they cover it, then they clear
  const host = layer('spell-whip', '<i></i>');
  const bar = host.firstChild;
  g.timeline({ onComplete: () => host.remove() })
    .fromTo(bar, { xPercent: -110 }, { xPercent: 0, duration: .2, ease: 'power3.in' })
    .call(go)
    .to(bar, { xPercent: 110, duration: .26, ease: 'power3.out', delay: .03 });
  toast(`Cut to: ${name}.`, 1800);
}

/* ---------- keyboard sheet ---------- */
const JUMPS = { t: ['top', 'the top'], f: ['film', 'film'], a: ['arena', 'the arena'], e: ['exact', 'exact tools'], u: ['uturu', 'Uturu'], h: ['hive', 'the hive'], r: ['galaxy', 'repo galaxy'], l: ['law', 'the law'], d: ['human', 'draw a human'], c: ['contact', 'contact'] };
export function jump(k) {
  const j = JUMPS[k]; if (!j) return false;
  const t = document.getElementById(j[0]); if (!t || t.hidden) return false;
  t.scrollIntoView({ behavior: state.reducedMotion ? 'instant' : 'smooth', block: 'start' });
  toast(`Jumped to ${j[1]}.`, 1500);
  return true;
}
let sheet = null, back = null;
export function keys() {
  if (sheet) { close(); return; }
  back = document.activeElement;
  sheet = document.createElement('div');
  sheet.className = 'keys-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'Keyboard controls');
  const row = (k, v) => `<li><kbd>${k}</kbd><span>${v}</span></li>`;
  sheet.innerHTML = `<div class="ks-card"><p class="ks-k">SHIP CONTROLS</p><ul>${[
    row('`', 'open the terminal'), row('?', 'this sheet'), row('Esc', 'close things'),
    row('g then t f a e u h r l d c', 'jump: top, film, arena, exact, Uturu, hive, repos, law, draw, contact'),
    row('← → J K L', 'move, whip, wave and dash in the Flow Arena bench'),
  ].join('')}</ul><p class="ks-note">Some words do things when typed anywhere. A few of them are on this page. ${(n => `${n} secret${n === 1 ? '' : 's'} found so far.`)(store.get('secrets', []).length)}</p><button type="button" class="tbtn">Close</button></div>`;
  document.body.append(sheet);
  const btn = sheet.querySelector('button'); btn.focus();
  btn.addEventListener('click', close);
  sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
  sheet.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); close(); } if (e.key === 'Tab') { e.preventDefault(); btn.focus(); } });
}
function close() { sheet?.remove(); sheet = null; back?.focus?.({ preventScroll: true }); }
