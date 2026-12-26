// Monkey Post (Artefact 12): its screens from the repo, and its first rule as a toy. Before kick-off a
// captain paces the goal out heel to toe; a cheeky CPU captain may shave half a pace; calling Ojoro!
// re-paces it. Posts are whatever the street has: stones, cement blocks, tyres, slippers.
import { $, $$, state, secret, emit, vibrate } from '../core.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const MARKERS = [
  ['stones', (g, x) => { g.append(mk('ellipse', { cx: x - 4, cy: 92, rx: 7, ry: 5, class: 'mp-post' }), mk('ellipse', { cx: x + 5, cy: 93, rx: 6, ry: 4, class: 'mp-post' })); }],
  ['cement blocks', (g, x) => { g.append(mk('rect', { x: x - 9, y: 78, width: 18, height: 16, rx: 1, class: 'mp-post' })); }],
  ['tyres', (g, x) => { g.append(mk('ellipse', { cx: x, cy: 88, rx: 11, ry: 7, class: 'mp-post', style: 'fill:#222' }), mk('ellipse', { cx: x, cy: 88, rx: 5, ry: 3, style: 'fill:#555' })); }],
  ['slippers', (g, x) => { g.append(mk('ellipse', { cx: x, cy: 92, rx: 10, ry: 4, class: 'mp-post', style: 'fill:#2f7bd8' }), mk('path', { d: `M${x - 4} 90 l4 -3 l4 3`, style: 'stroke:#fff;fill:none;stroke-width:1.4' })); }],
];
function mk(tag, attrs) { const n = document.createElementNS(SVGNS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; }

export default function monkeypost(ex, { gsap }) {
  // the arenas
  const shot = $('#mp-shot', ex), cap = $('#mp-cap', ex);
  $$('.mp-thumbs button', ex).forEach(b => b.addEventListener('click', () => {
    $$('.mp-thumbs button', ex).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    const im = new Image(); im.src = b.dataset.src;
    const swap = () => { shot.src = b.dataset.src; shot.alt = 'Monkey Post: ' + b.dataset.cap; cap.textContent = b.dataset.cap; };
    (im.decode ? im.decode() : Promise.resolve()).then(swap, swap);
  }));

  // pacing
  const feet = $('#mp-feet', ex), posts = $('#mp-posts', ex), read = $('#mp-read', ex), paceB = $('#mp-paceb', ex), ojoro = $('#mp-ojoro', ex);
  const STEP = 40, X0 = 60;
  let presses = 0, marker = 0, shaved = false, busy = false;
  function draw(paces, who) {
    feet.textContent = ''; posts.textContent = '';
    const end = X0 + paces * STEP, M = MARKERS[marker % MARKERS.length];
    M[1](posts, X0); M[1](posts, end);
    const n = Math.ceil(paces);
    const put = i => {
      const half = i + 1 > paces; const x = X0 + i * STEP + (half ? STEP / 4 : STEP / 2);
      const f = mk('path', { class: 'mp-foot', d: `M${x - (half ? 7 : 14)} 104 q${half ? 7 : 14} -9 ${half ? 14 : 28} 0 q-${half ? 7 : 14} 5 -${half ? 14 : 28} 0z` });
      feet.append(f);
      if (gsap && !state.reducedMotion && state.tier > 0) gsap.from(f, { opacity: 0, y: -10, duration: .25, ease: 'power2.out' });
    };
    if (!gsap || state.reducedMotion || state.tier === 0) { for (let i = 0; i < n; i++) put(i); return Promise.resolve(); }
    return new Promise(res => { let i = 0; const t = () => { put(i++); vibrate(4); if (i < n) setTimeout(t, 180); else res(); }; t(); });
  }
  paceB.addEventListener('click', async () => {
    if (busy) return; busy = true; presses++; marker++;
    // the first CPU captain always tries it; after that, about half of them do
    shaved = presses === 1 || Math.random() < .5;
    read.textContent = `The CPU captain paces it out with ${MARKERS[marker % MARKERS.length][0]}…`;
    await draw(shaved ? 5.5 : 6);
    read.textContent = shaved ? '5½ paces. Somebody shaved half a pace off your goal.' : 'Six full paces. Fair, this time.';
    ojoro.disabled = !shaved; busy = false;
  });
  ojoro.addEventListener('click', async () => {
    if (busy || !shaved) return; busy = true; ojoro.disabled = true;
    read.textContent = 'OJORO! Re-pacing it yourself…';
    emit('sfx', { k: 'crack' }); vibrate([20, 40, 20]);
    if (gsap && !state.reducedMotion) gsap.fromTo(ex.querySelector('.mp-pitch'), { x: -6 }, { x: 0, duration: .6, ease: 'elastic.out(1,.3)' });
    await draw(6);
    read.textContent = 'Six full paces. The goal is fair. Kick off.';
    shaved = false; busy = false; emit('ojoro'); secret('ojoro');
  });
  draw(6);
}
