// The living favicon. The static favicon.svg is Uranus with its tilted lime ring and two alien eyes; once
// the page is up (every tier but 0) this module redraws it on a 64 px canvas and swaps the tab's
// <link rel=icon> for the canvas' PNG data URL, only when something actually changes:
//   · reading progress: the ring fills with lime as the page scrolls (front half first, then behind)
//   · the tab goes hidden: the alien's eyes open and blink every few seconds (hidden tabs run timers at
//     about 1/s, so a blink is one tick); on return it winks once and closes them again
//   · Ask the alien: a comet runs around the ring while an answer is being written ('typing' on the bus)
//   · secrets: a small lime moon per secret found (five drawn at most), carried round as you read
//   · the soundtrack: while it plays the ring breathes, a few frames a second
// No rAF loop. Animated states run on one timer capped at 10 fps and stop the moment they end. With
// reduced motion or low-power mode nothing animates: the icon only changes state. Safari keeps the SVG.
import { state, store, on, onScroll, root } from './core.js';

const LIME = '#c6ff3d', S = 64, TAU = Math.PI * 2;
const RING = { cx: 32, cy: 32, rx: 7.5, ry: 27, rot: -14 * Math.PI / 180 };
const PLANET = 16.5;
const st = {
  progress: 0,     // 0..1 of the page read
  eyes: 0,         // 0 shut .. 1 open (left eye)
  wink: 0,         // 0 .. 1 right eye shut while left stays open
  spin: -1,        // comet angle on the ring, -1 when not asking
  moons: 0,        // secrets found
  moonArrive: 1,   // 0..1 entrance of the newest moon
  pulse: 0,        // 0..1 soundtrack breath
};
let link = null, ctx = null, cache = null, lastKey = '', timer = 0, hiddenT = 0, hiddenTicks = 0, alive = false;
const WINK = [[1, 0], [1, 0], [1, 0], [1, .5], [1, 1], [1, 1], [1, 1], [1, .5], [1, 0], [1, 0], [.66, 0], [.33, 0]];
let winkStep = 0, spinUntil = 0, typing = false, typingSafety = 0, winkStart = 0, arriveStart = 0, docH = 0;
const calm = () => state.reducedMotion || state.lowPower;
const music = () => root.dataset.music === 'playing';

/* ---------- drawing (resolution independent: everything in 64-unit space) ---------- */
function baseLayers(sz) {
  // the parts that never change: sky tile, stars, halo, and the lit planet with its bands and night side
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = sz; const x = c.getContext('2d'); x.scale(sz / S, sz / S); return [c, x]; };
  const [bg, b] = mk();
  let g = b.createRadialGradient(19, 16, 0, 19, 16, 61);
  g.addColorStop(0, '#0d1622'); g.addColorStop(.6, '#070a12'); g.addColorStop(1, '#05060a');
  b.fillStyle = g; rr(b, 0, 0, 64, 64, 14); b.fill();
  b.fillStyle = '#e8fffb';
  [[11, 13, .7, .7], [53, 50, .6, .5], [50, 12, .5, .45], [13, 51, .45, .4]].forEach(([x, y, r, a]) => { b.globalAlpha = a; b.beginPath(); b.arc(x, y, r, 0, TAU); b.fill(); });
  b.globalAlpha = .9; b.fillStyle = '#f4fffd'; b.beginPath();
  [[49.5, 18.5], [50.1, 20.4], [52, 21], [50.1, 21.6], [49.5, 23.5], [48.9, 21.6], [47, 21], [48.9, 20.4]].forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y)));
  b.fill(); b.globalAlpha = 1;
  g = b.createRadialGradient(32, 32, 12, 32, 32, 20); g.addColorStop(0, 'rgba(143,224,214,.22)'); g.addColorStop(1, 'rgba(143,224,214,0)');
  b.fillStyle = g; b.beginPath(); b.arc(32, 32, 20, 0, TAU); b.fill();

  const [pl, p] = mk();
  g = p.createRadialGradient(27.8, 26.9, 0, 27.8, 26.9, 25.7);
  [[0, '#f2fffc'], [.22, '#bff3ec'], [.55, '#8fe0d6'], [.8, '#3e9a94'], [1, '#1b4f51']].forEach(([o, c]) => g.addColorStop(o, c));
  p.fillStyle = g; p.beginPath(); p.arc(32, 32, PLANET, 0, TAU); p.fill();
  p.save(); p.beginPath(); p.arc(32, 32, PLANET, 0, TAU); p.clip();
  p.translate(32, 32); p.rotate(RING.rot);
  [[0, 4.2, '#f4fffd', 1.1, .28], [0, 10.5, '#2f7f7a', 1, .3], [-10, 3, '#ffffff', 1.6, .18]].forEach(([dx, rx, c, w, a]) => {
    p.globalAlpha = a; p.strokeStyle = c; p.lineWidth = w; p.beginPath(); p.ellipse(dx, 0, rx, 17, 0, 0, TAU); p.stroke();
  });
  p.restore(); p.globalAlpha = 1;
  g = p.createLinearGradient(32 - PLANET + 6.6, 32 - PLANET + 5, 32 + PLANET - 1.7, 32 + PLANET - 3.3);
  g.addColorStop(.42, 'rgba(5,6,10,0)'); g.addColorStop(.72, 'rgba(5,6,10,.62)'); g.addColorStop(1, 'rgba(5,6,10,.93)');
  p.fillStyle = g; p.beginPath(); p.arc(32, 32, PLANET, 0, TAU); p.fill();
  return { bg, pl, sz };
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

// a point on the ring at angle t (t = -π/2 is the top; decreasing t runs down the front, left half)
function ringPt(t, k = 1) {
  const x = RING.rx * k * Math.cos(t), y = RING.ry * k * Math.sin(t), c = Math.cos(RING.rot), s = Math.sin(RING.rot);
  return [RING.cx + x * c - y * s, RING.cy + x * s + y * c];
}
const isFront = t => Math.cos(t) < 0;
// stroke the ring from s0 to s1 (fractions of a turn from the top, front first) on one side only
function arc(c, s0, s1, front, style, w, alpha) {
  if (s1 <= s0) return;
  const N = Math.max(2, Math.ceil((s1 - s0) * 96));
  c.strokeStyle = style; c.lineWidth = w; c.globalAlpha = alpha; c.lineCap = 'round';
  let open = false, prev = null; c.beginPath();
  for (let i = 0; i <= N; i++) {
    const t = -Math.PI / 2 - (s0 + (s1 - s0) * i / N) * TAU, pt = ringPt(t);
    if (i) {
      const mid = -Math.PI / 2 - (s0 + (s1 - s0) * (i - .5) / N) * TAU; // a segment belongs to the side its middle is on
      if (isFront(mid) === front) { if (!open) { c.moveTo(prev[0], prev[1]); open = true; } c.lineTo(pt[0], pt[1]); } else open = false;
    }
    prev = pt;
  }
  c.stroke(); c.globalAlpha = 1;
}
function ring(c, front, s) {
  const w = 3.3 + s.pulse * .9;
  // the track: the whole ring, faint (the back half darker, it is in the planet's shadow)
  const dim = s.spin >= 0 ? .55 : 1; // the track steps back while the comet runs
  arc(c, 0, 1, front, front ? LIME : '#7fae2a', w * (front ? .82 : .78), (front ? .26 : .3) * dim);
  // read so far: lime, from the top down the front, then round the back
  if (s.progress > 0) arc(c, 0, s.progress, front, front ? LIME : '#93c934', front ? w : w * .8, front ? 1 : .8);
  if (front && s.progress > .002 && s.progress < .998) { // the head of the reading, a bright bead
    const t = -Math.PI / 2 - s.progress * TAU;
    if (isFront(t)) { const [x, y] = ringPt(t); c.fillStyle = '#f4ffd9'; c.beginPath(); c.arc(x, y, w * .62, 0, TAU); c.fill(); }
  }
  // asking: a comet runs round the ring
  if (s.spin >= 0) for (let k = 0; k < 5; k++) {
    const a = s.spin - k * .045;
    arc(c, a - .06, a, front, k ? LIME : '#ffffff', w * (k ? 1.2 - k * .1 : 1.4), 1 - k * .17);
  }
  if (front) arc(c, .03, .47, true, LIME, .7, .3 + .25 * Math.min(1, s.progress * 2)); // the inner ringlet
  if (s.pulse > 0) arc(c, 0, 1, front, LIME, w + 3.2 * s.pulse, .12 * s.pulse); // breath
}
const EYE = new Path2D('M0 .4C0-.9 1.5-1.8 4.3-1.7C3.6-.1 2.2 1.4.9 1.4C.3 1.4 0 1 0 .4Z');
function eye(c, open) {
  // shut: a lid line; open: the almond, opening from the lid
  if (open < 1) {
    c.globalAlpha = .55 * (1 - open) + .15; c.strokeStyle = LIME; c.lineWidth = .85; c.lineCap = 'round';
    c.beginPath(); c.moveTo(.6, -.1); c.quadraticCurveTo(2.6, 1.1, 4.1, -1.4); c.stroke(); c.globalAlpha = 1;
  }
  if (open > .02) { c.save(); c.translate(0, -.15); c.scale(1, open); c.translate(0, .15); c.fillStyle = LIME; c.fill(EYE); c.restore(); }
}
function eyes(c, s) {
  const look = Math.max(s.eyes, 0);
  if (look > 0) { // a faint lime glow under open eyes
    const g = c.createRadialGradient(40.4, 37.6, 0, 40.4, 37.6, 7); g.addColorStop(0, `rgba(198,255,61,${.22 * look})`); g.addColorStop(1, 'rgba(198,255,61,0)');
    c.fillStyle = g; c.beginPath(); c.arc(40.4, 37.6, 7, 0, TAU); c.fill();
  }
  c.save(); c.translate(40.4, 37.6); c.rotate(-20 * Math.PI / 180);
  c.save(); c.translate(.7, 0); eye(c, s.eyes * (1 - s.wink)); c.restore();
  c.save(); c.scale(-1, 1); c.translate(.7, 0); eye(c, s.eyes); c.restore();
  c.restore();
}
function moons(c, s) {
  const n = Math.min(5, s.moons); if (!n) return;
  // an orbit wide of the planet, carried round by the reading; the newest moon slides in along it
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    const a = s.progress * TAU + i * TAU / 5 - 2.5 - (last ? (1 - s.moonArrive) * 1.6 : 0);
    const x = 32 + 24 * Math.cos(a), y = 32 + 23 * Math.sin(a);
    const r = 2.2 * (last ? .4 + .6 * s.moonArrive : 1);
    c.globalAlpha = last ? .35 + .65 * s.moonArrive : 1;
    c.fillStyle = 'rgba(198,255,61,.22)'; c.beginPath(); c.arc(x, y, r + 1.2, 0, TAU); c.fill();
    c.fillStyle = LIME; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.save(); c.clip(); c.fillStyle = 'rgba(5,6,10,.4)'; c.beginPath(); c.arc(x + r * .55, y + r * .5, r * .85, 0, TAU); c.fill(); c.restore(); // its own night side
    c.globalAlpha = 1;
  }
}
function draw(c, sz, s, base) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, sz, sz);
  c.drawImage(base.bg, 0, 0);
  c.setTransform(sz / S, 0, 0, sz / S, 0, 0);
  ring(c, false, s);
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(base.pl, 0, 0); c.setTransform(sz / S, 0, 0, sz / S, 0, 0);
  eyes(c, s);
  ring(c, true, s);
  moons(c, s);
}

/** Render any state at any size (tests, the contact sheet). */
export function snapshot(over = {}, sz = 256) {
  const c = document.createElement('canvas'); c.width = c.height = sz;
  draw(c.getContext('2d'), sz, { ...st, ...over }, baseLayers(sz));
  return c.toDataURL('image/png');
}

/* ---------- the tab ---------- */
function paint() {
  if (!alive) return;
  const key = [Math.round(st.progress * 96), st.eyes.toFixed(2), st.wink.toFixed(2), st.spin.toFixed(3), st.moons, st.moonArrive.toFixed(2), st.pulse.toFixed(2)].join('|');
  if (key === lastKey) return;
  lastKey = key;
  draw(ctx, S, st, cache);
  link.href = ctx.canvas.toDataURL('image/png');
}

// one timer for every animated state, at most 10 fps, and none at all when nothing moves
function animating(now) {
  if (calm() || document.hidden) return 0;
  if (typing || now < spinUntil) return 100;
  if (winkStart || st.moonArrive < 1) return 100;
  if (music() && state.tier >= 2) return 200;
  return 0;
}
function tick() {
  timer = 0;
  const now = performance.now();
  // ask: the comet goes round about once a second
  if (!calm() && (typing || now < spinUntil)) st.spin = (now / 1000 * 1.1) % 1; else st.spin = -1;
  // the return: eyes open, the right one winks, then both close. Stepped one frame per tick rather than
  // timed, so a busy main thread slows the wink down instead of skipping it.
  if (winkStart) {
    const f = WINK[winkStep++];
    if (f) { st.eyes = f[0]; st.wink = f[1]; } else { winkStart = 0; winkStep = 0; st.eyes = 0; st.wink = 0; }
  }
  if (st.moonArrive < 1) st.moonArrive = Math.min(1, (now - arriveStart) / 1500);
  st.pulse = !calm() && music() && state.tier >= 2 && !document.hidden ? .5 + .5 * Math.sin(now / 1000 * TAU * .55) : 0;
  paint();
  const next = animating(now);
  if (next && !timer) timer = setTimeout(tick, next);
}
function kick() { if (!timer) timer = setTimeout(tick, 0); }

function onHidden() {
  clearTimeout(timer); timer = 0; winkStart = 0; winkStep = 0; st.spin = -1; st.pulse = 0; st.wink = 0;
  st.eyes = 1; hiddenTicks = 0; paint();
  if (calm()) return;
  // hidden tabs fire timers about once a second: one tick shut every four reads as a blink
  clearInterval(hiddenT);
  hiddenT = setInterval(() => { hiddenTicks++; st.eyes = hiddenTicks % 4 === 3 ? .08 : 1; paint(); }, 1000);
}
function onShown() {
  clearInterval(hiddenT); hiddenT = 0;
  if (calm()) { st.eyes = 0; st.wink = 0; paint(); return; }
  winkStart = performance.now(); winkStep = 0; st.eyes = 1; st.wink = 0; kick();
}

function measure() { docH = Math.max(1, document.documentElement.scrollHeight - innerHeight); }
let scrollT = 0;
function onScrolled() {
  if (scrollT) return;
  // at most ten updates a second while scrolling, and only when the ring would visibly change
  scrollT = setTimeout(() => {
    scrollT = 0;
    const p = Math.min(1, Math.max(0, scrollY / docH));
    if (Math.round(p * 96) !== Math.round(st.progress * 96)) { st.progress = p; paint(); }
  }, 100);
}

export default function init() {
  if (alive || state.tier === 0) return;
  alive = true;
  const cv = document.createElement('canvas'); cv.width = cv.height = S; ctx = cv.getContext('2d');
  cache = baseLayers(S);
  // one icon link the page owns from now on (the static ones go, apple-touch-icon stays)
  const old = [...document.querySelectorAll('link[rel~="icon"]')];
  link = document.createElement('link'); link.rel = 'icon'; link.type = 'image/png'; link.id = 'fav-live';
  old.forEach(l => l.remove()); document.head.append(link);
  st.moons = store.get('secrets', []).length;
  measure(); new ResizeObserver(measure).observe(document.body); addEventListener('resize', measure, { passive: true });
  st.progress = Math.min(1, Math.max(0, scrollY / docH));
  onScroll(onScrolled);
  document.addEventListener('visibilitychange', () => (document.hidden ? onHidden() : onShown()));
  on('typing', v => {
    typing = !!v; clearTimeout(typingSafety);
    if (typing) { typingSafety = setTimeout(() => { typing = false; }, 9000); spinUntil = performance.now() + 900; }
    if (calm()) { st.spin = typing ? .12 : -1; paint(); } else kick();
  });
  on('asked', () => { spinUntil = Math.max(spinUntil, performance.now() + 700); if (!calm()) kick(); });
  on('secret', () => { st.moons = store.get('secrets', []).length; if (calm()) { st.moonArrive = 1; paint(); } else { st.moonArrive = 0; arriveStart = performance.now(); kick(); } });
  new MutationObserver(() => { if (!calm()) kick(); else paint(); }).observe(root, { attributes: true, attributeFilter: ['data-music'] });
  on('motion', kick); on('power', kick);
  on('tier', t => { if (t === 0) stop(old); });
  if (document.hidden) onHidden(); else paint();
  window.__favicon = { state: st, snapshot, get href() { return link?.href; } };
}
function stop(old) {
  alive = false; clearTimeout(timer); clearInterval(hiddenT); timer = hiddenT = 0;
  link?.remove(); old.forEach(l => document.head.append(l));
}
