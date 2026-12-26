// Flow Arena's determinism rule, as a 2D miniature written for this page (not the game's code).
// The fight is stepped at a fixed 60 steps per second in whole numbers only: positions, health,
// frame counters and the bot's random source are integers, so the same inputs always give the same
// fight. Every frame folds the state into a 32-bit FNV-1a trace; the bout's checkpoints are then
// sealed with SHA-256 (WebCrypto). Replay runs the fight again from the input log alone and must
// land on the same seal; shifting one input by one frame must not.
import { el, sha256, state, vibrate, toast, emit, secret } from '../core.js';

const ROUND = 600, W = 960, FLOOR = 0, LEFT = 60, RIGHT = 900;
// frame data, whole frames at 60 fps: [startup, active, recovery]
const FD = {
  whip: [6, 3, 14], wave: [10, 1, 16], dash: [0, 10, 6],
  boulder: [16, 1, 20], pillar: [20, 6, 22],
};
const K = { L: 1, R: 2, WHIP: 4, WAVE: 8, DASH: 16 };
const ST = { idle: 0, walk: 1, whip: 2, wave: 3, dash: 4, boulder: 5, pillar: 6, hit: 7, ko: 8 };

/* ---------------- the simulation (pure, integer) ---------------- */
function fresh(seed = 0x51F0A2) {
  const p = (x, kind) => ({ x, hp: 100, st: 'idle', t: 0, stun: 0, cdA: 0, cdB: 0, el: kind });
  return { f: 0, rng: seed >>> 0, p: [p(260, 'water'), p(700, 'earth')], proj: [], pud: [], pil: [], over: 0, hits: 0 };
}
const rnd = S => { let x = S.rng; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; S.rng = x >>> 0; return S.rng % 1000; };
const phase = (st, t) => { const d = FD[st]; if (!d) return ''; return t < d[0] ? 's' : t < d[0] + d[1] ? 'a' : t < d[0] + d[1] + d[2] ? 'r' : ''; };
const busy = P => P.st !== 'idle' && P.st !== 'walk';
const face = (S, i) => (S.p[1 - i].x >= S.p[i].x ? 1 : -1);
const clampX = x => Math.max(LEFT, Math.min(RIGHT, x));
function hurt(S, i, dmg, stun, kb, from) {
  const P = S.p[i];
  if (P.st === 'dash' && P.t >= 2 && P.t <= 7) return false; // dash is invulnerable on frames 2–7
  P.hp = Math.max(0, P.hp - dmg); P.st = P.hp ? 'hit' : 'ko'; P.t = 0; P.stun = stun;
  P.x = clampX(P.x + (P.x >= from ? kb : -kb)); S.hits++;
  return true;
}
function start(P, st) { P.st = st; P.t = 0; }

function step(S, input) {
  if (S.over) return;
  const [A, B] = S.p;
  // --- Water (the player) ---
  const fa = face(S, 0);
  if (!busy(A)) {
    if (input & K.DASH && !A.cdB) { start(A, 'dash'); A.cdB = 45; A.dashDir = input & K.L ? -1 : input & K.R ? 1 : fa; }
    else if (input & K.WAVE && !A.cdA) { start(A, 'wave'); A.cdA = 75; }
    else if (input & K.WHIP) start(A, 'whip');
    else if (input & (K.L | K.R)) { A.st = 'walk'; A.x = clampX(A.x + (input & K.L ? -5 : 5)); }
    else A.st = 'idle';
  }
  // --- Earth (the bot): a seeded, integer decision every 12 frames ---
  const fb = face(S, 1), dist = Math.abs(A.x - B.x);
  if (!busy(B)) {
    if (S.f % 12 === 0) {
      const r = rnd(S);
      if (dist < 190 && r < 420) { start(B, 'pillar'); B.target = A.x; }
      else if (!B.cdA && dist > 240 && r < 560) { start(B, 'boulder'); B.cdA = 80; }
      else B.want = dist > 230 ? fb : dist < 140 && r < 700 ? -fb : 0;
    }
    if (!busy(B)) {
      const slow = S.pud.some(u => Math.abs(u.x - B.x) < u.w >> 1);
      const v = slow ? 1 : 3;
      if (B.want) { B.st = 'walk'; B.x = clampX(B.x + B.want * v); } else B.st = 'idle';
    }
  }
  // --- advance states, fire moves on their first active frame ---
  for (let i = 0; i < 2; i++) {
    const P = S.p[i], f = face(S, i);
    if (P.cdA) P.cdA--; if (P.cdB) P.cdB--;
    if (P.st === 'hit') { if (++P.t >= P.stun) start(P, 'idle'); continue; }
    if (P.st === 'ko') continue;
    if (!busy(P)) continue;
    const d = FD[P.st]; const ph = phase(P.st, P.t);
    if (P.st === 'dash' && ph === 'a') P.x = clampX(P.x + P.dashDir * 16);
    if (P.st === 'whip' && ph === 'a' && P.t === d[0]) {
      const O = S.p[1 - i]; const dx = (O.x - P.x) * f;
      if (dx > 0 && dx < 200) hurt(S, 1 - i, 7, 14, 18, P.x);
    }
    if (P.st === 'wave' && P.t === d[0]) S.proj.push({ k: 'wave', x: P.x + f * 30, v: f * 11, o: i, age: 0 });
    if (P.st === 'boulder' && P.t === d[0]) S.proj.push({ k: 'rock', x: P.x + f * 24, v: f * 8, o: i, age: 0 });
    if (P.st === 'pillar' && P.t === 0) S.pil.push({ x: P.target, t: 0, o: i });
    if (++P.t >= d[0] + d[1] + d[2]) start(P, 'idle');
  }
  // --- projectiles ---
  for (const q of S.proj) {
    q.x += q.v; q.age++;
    const O = S.p[1 - q.o];
    if (!q.dead && Math.abs(q.x - O.x) < 26 && O.st !== 'ko') {
      const dmg = q.k === 'wave' ? 9 : 11;
      if (hurt(S, 1 - q.o, dmg, q.k === 'wave' ? 16 : 18, 22, q.x - q.v)) { q.dead = 1; if (q.k === 'wave') S.pud.push({ x: q.x, w: 130, t: 300 }); }
    }
    if (q.x < 20 || q.x > W - 20) { q.dead = 1; if (q.k === 'wave') S.pud.push({ x: clampX(q.x), w: 130, t: 300 }); }
  }
  S.proj = S.proj.filter(q => !q.dead);
  // --- pillars erupt where the target stood when the bot committed ---
  for (const c of S.pil) {
    c.t++;
    if (c.t === FD.pillar[0]) { const O = S.p[1 - c.o]; if (Math.abs(O.x - c.x) < 36) hurt(S, 1 - c.o, 13, 20, 26, c.x); }
  }
  S.pil = S.pil.filter(c => c.t < FD.pillar[0] + FD.pillar[1] + 10);
  for (const u of S.pud) u.t--;
  S.pud = S.pud.filter(u => u.t > 0).slice(-4);
  S.f++;
  if (!A.hp || !B.hp || S.f >= ROUND) S.over = 1;
}
// FNV-1a over every integer in the state
function fold(S, h) {
  const mix = v => { h ^= v & 0xffff; h = Math.imul(h, 16777619); h ^= v >>> 16 & 0xffff; h = Math.imul(h, 16777619); };
  mix(S.f); mix(S.rng);
  for (const P of S.p) { mix(P.x); mix(P.hp); mix(ST[P.st]); mix(P.t); mix(P.cdA); mix(P.cdB); mix((P.want | 0) + 2); }
  for (const q of S.proj) { mix(q.x); mix(q.age); }
  for (const u of S.pud) { mix(u.x); mix(u.t); }
  for (const c of S.pil) { mix(c.x); mix(c.t); }
  return h >>> 0;
}
// run a whole bout from an input log, headless: the per-frame trace and positions
function simulate(log) {
  const S = fresh(); let h = 0x811c9dc5; const trace = [], pos = [];
  while (!S.over) { step(S, log[S.f] || 0); h = fold(S, h); trace.push(h); pos.push(S.p[0].x, S.p[1].x); }
  return { S, trace, pos, h };
}
const seal = trace => sha256(trace.filter((_, i) => i % 60 === 59 || i === trace.length - 1).map(h => h.toString(16).padStart(8, '0')).join('|'));
const hex8 = h => (h >>> 0).toString(16).padStart(8, '0');

/* ---------------- challenge links ----------------
 * A bout is its input log, and the log is mostly long runs of the same buttons. It travels in the URL
 * hash as runs: a version byte, then per run the 5-bit button mask and its length in frames (a 7-bit
 * varint), base64url. A full ten-second bout is usually a few hundred characters. The hash never
 * reaches a server; whoever opens the link replays the same 600 frames and gets the same seal. */
export function packLog(log) {
  const out = [1]; let i = 0;
  while (i < log.length) {
    const m = log[i] | 0; let n = 1; while (i + n < log.length && (log[i + n] | 0) === m) n++;
    out.push(m & 31); let v = n; do { let b = v & 127; v >>>= 7; if (v) b |= 128; out.push(b); } while (v);
    i += n;
  }
  return btoa(String.fromCharCode(...out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unpackLog(code) {
  const bin = atob(String(code).replace(/-/g, '+').replace(/_/g, '/'));
  const b = Uint8Array.from(bin, c => c.charCodeAt(0));
  if (b[0] !== 1) throw new Error('unknown fight format');
  const log = []; let i = 1;
  while (i < b.length) {
    const m = b[i++]; if (m > 31) throw new Error('bad input mask');
    let n = 0, sh = 0, x; do { if (i >= b.length) throw new Error('cut short'); x = b[i++]; n |= (x & 127) << sh; sh += 7; } while (x & 128 && sh < 21);
    if (log.length + n > ROUND) throw new Error('longer than a round');
    for (let k = 0; k < n; k++) log.push(m);
  }
  return log;
}

/* ---------------- a demo pilot for visitors who would rather watch ---------------- */
function demoLog() {
  const S = fresh(); const log = []; let s = 0x2F6E2B1; const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % 100; };
  let hold = 0, mask = 0;
  while (!S.over) {
    if (hold-- <= 0) {
      const d = S.p[1].x - S.p[0].x, ad = Math.abs(d), dir = d > 0 ? K.R : K.L;
      const k = r();
      mask = ad > 260 ? (k < 35 ? K.WAVE : dir) : ad < 120 ? (k < 40 ? K.DASH | (dir === K.R ? K.L : K.R) : K.WHIP) : (k < 55 ? K.WHIP : k < 75 ? dir : K.WAVE);
      hold = 4 + r() % 10;
    }
    log.push(mask); step(S, mask);
  }
  return log;
}

/* ---------------- the bench ---------------- */
export default function duel(node) {
  const reduced = state.reducedMotion, lean = state.tier <= 1;
  const cv = el('canvas', { class: 'du-cv', role: 'img', 'aria-label': 'Sunset Dojo, side view: Water on the left, an Earth bot on the right.' });
  const strip = el('canvas', { class: 'du-strip', 'aria-hidden': 'true' });
  const stage = el('div', { class: 'du-stage', tabindex: '0', 'aria-describedby': 'du-keys' }, cv, el('span', { class: 'du-tag', 'aria-hidden': 'true' }));
  const tag = stage.lastChild;
  const pad = (k, label, txt) => el('button', { class: 'du-pad', type: 'button', 'data-k': k, 'aria-label': label, text: txt });
  const pads = el('div', { class: 'du-pads', role: 'group', 'aria-label': 'Fight controls' },
    pad(K.L, 'Move left', '◀'), pad(K.R, 'Move right', '▶'), pad(K.WHIP, 'Water whip', 'WHIP'), pad(K.WAVE, 'Wave', 'WAVE'), pad(K.DASH, 'Dash', 'DASH'));
  const fight = el('button', { class: 'tbtn hot', type: 'button', text: 'Fight · 10 s' });
  const demo = el('button', { class: 'tbtn', type: 'button', text: 'Watch a demo bout' });
  const replay = el('button', { class: 'tbtn', type: 'button', text: 'Replay from inputs', disabled: true });
  const nudge = el('button', { class: 'tbtn', type: 'button', text: 'Shift one input by 1 frame', disabled: true });
  const send = el('button', { class: 'tbtn', type: 'button', text: 'Send this fight', hidden: true });
  const ledger = el('dl', { class: 'du-ledger' });
  const row = (k) => { const dd = el('dd', { text: '—' }); ledger.append(el('div', {}, el('dt', { text: k }), dd)); return dd; };
  const Lrun = row('Your bout'), Lrep = row('Replay'), Lver = row('Verdict');
  const Lch = row('Challenge'); Lch.parentNode.hidden = true;
  const status = el('p', { class: 'ch-status du-status', role: 'status', 'aria-live': 'polite' });
  const keys = el('p', { class: 'du-keys', id: 'du-keys', text: 'Keys, with the arena focused: ← → move · J whip · K wave · L dash.' });
  node.append(el('div', { class: 'bench-ui' }, fight, demo, replay, nudge, send), stage, strip, pads, keys, ledger, status);

  let S = fresh(), mode = 'idle', log = [], held = 0, play = null, ghost = null, orig = null, origSeal = '', h = 0x811c9dc5;
  let hist = [], shake = 0, banner = 0, raf = 0, seen = false, acc = 0, last = 0;
  let rival = null; // a fight that arrived by link: { log, res, seal, who, a, b }
  let ctx, cw = 0, ch = 0, bg = null, sctx, sw = 0;

  /* ---- drawing ---- */
  function size() {
    const r = stage.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(devicePixelRatio || 1, lean ? 1.25 : 2);
    cw = Math.round(r.width); ch = Math.round(r.height);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the dojo is painted once per size into its own bitmap; each frame copies it
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
    const g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, ch);
    sky.addColorStop(0, '#2a1640'); sky.addColorStop(.45, '#c2466a'); sky.addColorStop(.72, '#f39a4c'); sky.addColorStop(.73, '#5b2a22'); sky.addColorStop(1, '#2b1712');
    g.fillStyle = sky; g.fillRect(0, 0, cw, ch);
    g.fillStyle = 'rgba(255,214,140,.85)'; g.beginPath(); g.arc(cw * .5, ch * .7, ch * .2, Math.PI, 0); g.fill();
    g.fillStyle = '#2b1420';
    const roof = (x, y, w) => { g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - w * .45, x + w, y); g.lineTo(x + w * .8, y + 5); g.lineTo(x - w * .8, y + 5); g.fill(); g.fillRect(x - w * .55, y + 5, w * 1.1, ch * .73 - y - 5); };
    roof(cw * .16, ch * .48, cw * .09); roof(cw * .16, ch * .4, cw * .06); roof(cw * .86, ch * .53, cw * .08);
    g.fillRect(cw * .3, ch * .58, 6, ch * .15); g.fillRect(cw * .4, ch * .58, 6, ch * .15); g.fillRect(cw * .28, ch * .57, cw * .14, 5);
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1;
    for (let i = 0; i < 14; i++) { const y = ch * .73 + (i * i) * ch * .0016; g.beginPath(); g.moveTo(0, y); g.lineTo(cw, y); g.stroke(); }
    // frame-data strip: two rows, one column per frame for the last 120 frames
    const sr = strip.getBoundingClientRect(); sw = Math.round(sr.width);
    strip.width = Math.round(sw * dpr); strip.height = Math.round(26 * dpr);
    sctx = strip.getContext('2d'); sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const sx = x => x / W * cw, gy = () => ch * .78;
  const COL = { water: '#4fc3ff', earth: '#c98a4b' };
  function fighter(P, i, alpha = 1, outline = false) {
    const x = sx(P.x), y = gy(), f = face(S, i), s = ch / 260;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.scale(f * s, s);
    const ph = phase(P.st, P.t);
    const tilt = P.st === 'hit' ? -10 : P.st === 'dash' ? 12 : P.st === 'walk' ? 3 : 0;
    ctx.rotate(tilt * Math.PI / 180);
    const c = outline ? 'rgba(160,240,255,.9)' : COL[P.el];
    ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = outline ? c : '#1b1012';
    const stride = P.st === 'walk' ? Math.sin(S.f * .5 + i) * 9 : 0;
    // legs (barefoot, like every Flow Arena fighter)
    ctx.beginPath(); ctx.moveTo(-6, -38); ctx.lineTo(-10 + stride, 0); ctx.moveTo(6, -38); ctx.lineTo(10 - stride, 0); ctx.stroke();
    // body
    ctx.fillStyle = outline ? 'transparent' : c; ctx.strokeStyle = outline ? c : 'rgba(0,0,0,.35)'; ctx.lineWidth = outline ? 2 : 2;
    ctx.beginPath(); ctx.ellipse(0, -62, 15, 27, 0, 0, Math.PI * 2); outline ? ctx.stroke() : (ctx.fill(), ctx.stroke());
    ctx.beginPath(); ctx.arc(2, -100, 11, 0, Math.PI * 2); outline ? ctx.stroke() : (ctx.fillStyle = '#e8c39a', ctx.fill());
    // arms by state
    ctx.lineWidth = 6; ctx.strokeStyle = outline ? c : '#1b1012';
    const reach = ph === 'a' ? 1 : ph === 's' ? .35 : ph === 'r' ? .6 : 0;
    ctx.beginPath(); ctx.moveTo(4, -76);
    if (P.st === 'whip' || P.st === 'wave' || P.st === 'boulder') ctx.lineTo(18 + 16 * reach, -78 + (P.st === 'boulder' ? -22 * (1 - reach) : 0));
    else if (P.st === 'pillar') ctx.lineTo(14, -60 + 18 * reach);
    else if (P.st === 'hit') ctx.lineTo(-14, -90);
    else ctx.lineTo(14, -60);
    ctx.stroke();
    if (!outline && P.st === 'whip' && ph !== '') {
      // the water whip: a quadratic lash that cracks out on the active frames
      const full = 200 / W * cw / s - 34; // the lash reaches exactly the whip's 200-unit hit range
      const L = ph === 'a' ? full : ph === 's' ? full * .2 : full * .45;
      ctx.strokeStyle = 'rgba(120,220,255,.9)'; ctx.lineWidth = ph === 'a' ? 5 : 3;
      ctx.beginPath(); ctx.moveTo(34, -78); ctx.quadraticCurveTo(34 + L * .5, -110 + (ph === 'a' ? 30 : -10), 34 + L, -70); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.restore();
  }
  function draw() {
    if (!ctx) size(); if (!ctx) return;
    ctx.save();
    if (shake && !reduced) { ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake * .6); shake = Math.max(0, shake - 1); }
    ctx.drawImage(bg, 0, 0, cw, ch);
    const y = gy();
    for (const u of S.pud) { ctx.fillStyle = `rgba(90,190,255,${.18 + .3 * Math.min(1, u.t / 60)})`; ctx.beginPath(); ctx.ellipse(sx(u.x), y + 4, sx(u.w) / 2, 6, 0, 0, Math.PI * 2); ctx.fill(); }
    for (const c of S.pil) {
      const x = sx(c.x);
      if (c.t < FD.pillar[0]) { ctx.strokeStyle = 'rgba(255,180,90,.9)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y + 4, 22, 6, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
      else { const k = Math.min(1, (c.t - FD.pillar[0] + 1) / 3) * (1 - Math.max(0, c.t - FD.pillar[0] - FD.pillar[1]) / 10); ctx.fillStyle = '#8a5a34'; ctx.fillRect(x - 16, y - 90 * k * ch / 260, 32, 90 * k * ch / 260); ctx.fillStyle = '#b57a46'; ctx.fillRect(x - 16, y - 90 * k * ch / 260, 32, 6); }
    }
    if (ghost && mode === 'replay') {
      const i = Math.min(ghost.length / 2 - 1, S.f) * 2;
      fighter({ ...S.p[0], x: ghost[i], st: 'idle', t: 0 }, 0, .55, true);
      fighter({ ...S.p[1], x: ghost[i + 1], st: 'idle', t: 0 }, 1, .55, true);
    }
    S.p.forEach((P, i) => {
      if (P.st === 'dash' && !reduced && !lean) for (let k = 1; k <= 2; k++) fighter({ ...P, x: P.x - P.dashDir * 16 * k * 1.5 }, i, .18 * (3 - k));
      fighter(P, i);
      if (P.st === 'hit' && P.t < 3 && !reduced) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(sx(P.x), y - 62 * ch / 260, 30 * ch / 260, 0, Math.PI * 2); ctx.fill(); }
    });
    for (const q of S.proj) {
      const x = sx(q.x);
      if (q.k === 'wave') { ctx.strokeStyle = 'rgba(140,225,255,.95)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x - Math.sign(q.v) * 10, y - 40 * ch / 260, 22 * ch / 260, -1.1, 1.1); if (q.v < 0) { ctx.beginPath(); ctx.arc(x + 10, y - 40 * ch / 260, 22 * ch / 260, Math.PI - 1.1, Math.PI + 1.1); } ctx.stroke(); }
      else { const arc = Math.sin(Math.min(1, q.age / 50) * Math.PI) * 50 * ch / 260; ctx.fillStyle = '#7a4f2c'; ctx.beginPath(); ctx.arc(x, y - 40 * ch / 260 - arc, 12 * ch / 260, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
    // HUD: health, round clock, frame counter and the live trace
    const bw = cw * .36;
    S.p.forEach((P, i) => {
      const x = i ? cw - 12 - bw : 12;
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x, 10, bw, 10);
      ctx.fillStyle = i ? '#e0a060' : '#6fd0ff'; const w = bw * P.hp / 100; ctx.fillRect(i ? x + bw - w : x, 10, w, 10);
    });
    ctx.font = '600 11px ui-monospace,monospace'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil((ROUND - S.f) / 60)).padStart(2, '0'), cw / 2, 20);
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = '10px ui-monospace,monospace';
    ctx.fillText(`F ${String(S.f).padStart(4, '0')}/${ROUND}`, 12, 34);
    ctx.textAlign = 'right'; ctx.fillText(`trace ${hex8(h)}`, cw - 12, 34);
    ctx.textAlign = 'left';
    const fd = P => { const ph = phase(P.st, P.t); const d = FD[P.st]; return d ? `${P.st.toUpperCase()} s${d[0]} a${d[1]} r${d[2]} · ${ph || '·'}${P.t}` : P.st.toUpperCase(); };
    ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fillText(fd(S.p[0]), 12, ch - 10); ctx.textAlign = 'right'; ctx.fillText(fd(S.p[1]), cw - 12, ch - 10); ctx.textAlign = 'left';
    if (banner > 0) {
      ctx.fillStyle = `rgba(0,0,0,${Math.min(.5, banner / 40)})`; ctx.fillRect(0, ch * .36, cw, 42);
      ctx.fillStyle = '#fff6d8'; ctx.font = `800 ${Math.round(Math.min(26, cw / 18))}px system-ui,sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(bannerText, cw / 2, ch * .36 + 29); ctx.textAlign = 'left';
    }
    // frame-data strip
    if (sctx) {
      sctx.clearRect(0, 0, sw, 26);
      const n = 120, cwid = sw / n;
      for (let k = 0; k < hist.length; k++) {
        const [a, b] = hist[k]; const x = (n - hist.length + k) * cwid;
        sctx.fillStyle = a; sctx.fillRect(x, 2, Math.max(1, cwid - .5), 10);
        sctx.fillStyle = b; sctx.fillRect(x, 14, Math.max(1, cwid - .5), 10);
      }
    }
  }
  let bannerText = '';
  const PC = { s: '#f5c84b', a: '#ff5d4d', r: '#4d8dff' };
  const colOf = P => P.st === 'hit' ? '#b06cff' : P.st === 'ko' ? '#fff' : P.st === 'dash' ? '#4ff0d0' : PC[phase(P.st, P.t)] || (P.st === 'walk' ? '#3a3f52' : '#1c2030');

  /* ---- running ---- */
  function tick(now) {
    raf = 0;
    if (mode === 'idle' || !seen || document.hidden) { last = 0; return; }
    // lean phones draw at most 30 times a second; the simulation still steps at 60 from the elapsed time
    if (lean && last && now - last < 30) { raf = requestAnimationFrame(tick); return; }
    const dt = last ? Math.min(100, now - last) : 16.7; last = now; acc += dt;
    // fixed 60 steps per second, whatever the screen's own rate; at most 6 steps per drawn frame
    let n = 0;
    while (acc >= 1000 / 60 && n < 6) {
      acc -= 1000 / 60; n++;
      if (banner > 0) { banner--; continue; }
      if (S.over) break;
      const input = mode === 'live' ? held : (play[S.f] || 0);
      if (mode === 'live') log[S.f] = input;
      const hp0 = S.p[0].hp + S.p[1].hp;
      step(S, input); h = fold(S, h);
      if (S.p[0].hp + S.p[1].hp < hp0) { shake = 7; if (mode === 'live') vibrate(12); emit('sfx', { k: 'hit', f: S.f }); }
      hist.push([colOf(S.p[0]), colOf(S.p[1])]); if (hist.length > 120) hist.shift();
    }
    if (n === 6) acc = 0;
    draw();
    if (S.over && banner <= 0) { finish(); return; }
    raf = requestAnimationFrame(tick);
  }
  const run = () => { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
  function begin(m, inputs, label) {
    S = fresh(); h = 0x811c9dc5; hist = []; acc = 0; mode = m; play = inputs;
    if (m === 'live') { log = []; held = 0; }
    banner = reduced ? 1 : 45; bannerText = label;
    tag.textContent = m === 'replay' ? 'REPLAY' : m === 'demo' ? 'DEMO PILOT' : m === 'rival' ? 'THEIR FIGHT' : 'LIVE';
    stage.classList.toggle('replaying', m === 'replay');
    [fight, demo, replay, nudge, send].forEach(b => { b.disabled = true; });
    if (m === 'live') stage.focus({ preventScroll: true });
    emit('act', { k: 'duel', m }); // the director counts bouts and replays (js/director.js)
    run();
  }
  async function finish() {
    const was = mode; mode = 'idle'; stage.classList.remove('replaying');
    [fight, demo, send].forEach(b => { b.disabled = false; });
    const res = simulate(was === 'live' ? log : play); // a headless twin, to fill the ledger exactly
    const sealHex = await seal(res.trace);
    const [A, B] = S.p; const who = A.hp === B.hp ? 'Draw' : A.hp > B.hp ? 'Water wins' : 'Earth wins';
    bannerText = `${who} · ${A.hp}–${B.hp}`; banner = 40; draw();
    if (was === 'rival') {
      const same = sealHex === rival.seal;
      Lch.textContent = `their bout: ${who.toLowerCase()} ${A.hp}–${B.hp} · ${res.trace.length} frames · seal ${sealHex ? sealHex.slice(0, 16) : hex8(res.h)}`;
      status.textContent = `That was their fight, rebuilt here frame by frame from the link alone${same ? ', and it lands on the same seal' : ''}. Your turn: same Earth bot, same seed. Press Fight.`;
      fight.textContent = 'Fight the same bot · 10 s';
      replay.disabled = nudge.disabled = !orig; send.disabled = !orig;
      return;
    }
    if (was === 'live' || was === 'demo') {
      orig = { log: (was === 'live' ? log : play).slice(), res, seal: sealHex };
      origSeal = sealHex;
      const presses = orig.log.reduce((n, m, i) => n + (m && m !== (orig.log[i - 1] || 0) ? 1 : 0), 0);
      Lrun.textContent = `${res.trace.length} frames · ${presses} input changes · ${who.toLowerCase()} ${A.hp}–${B.hp} · seal ${sealHex ? sealHex.slice(0, 16) : hex8(res.h)}`;
      Lrep.textContent = '—'; Lver.textContent = 'Press Replay: the fight runs again from the input log alone.';
      replay.disabled = false; nudge.disabled = false;
      status.textContent = `${who}. Every frame was stepped in whole numbers and folded into the trace; ${res.trace.length} frames sealed.`;
      send.hidden = false;
      if (rival && was === 'live') {
        const margin = (A.hp - B.hp) - (rival.a - rival.b);
        secret('fight');
        Lch.textContent = `you ${A.hp}–${B.hp} · them ${rival.a}–${rival.b} · ${margin > 0 ? 'you beat their fight' : margin < 0 ? 'their fight was better' : 'dead level'} · seals ${sealHex === rival.seal ? 'identical: you fought the same fight' : 'differ: two different fights'}`;
      }
    } else {
      const same = sealHex === origSeal && res.h === orig.res.h;
      let div = -1; for (let i = 0; i < res.trace.length || i < orig.res.trace.length; i++) if (res.trace[i] !== orig.res.trace[i]) { div = i; break; }
      Lrep.textContent = `${res.trace.length} frames · seal ${sealHex ? sealHex.slice(0, 16) : hex8(res.h)}`;
      Lver.innerHTML = same ? '<b class="ok">MATCH</b> · same inputs, same fight, to the frame' : `<b class="bad">DIVERGED</b> at frame ${String(div).padStart(4, '0')} · one frame late is a different fight`;
      status.textContent = same ? 'Replay matches: the same inputs produced the same 600 frames, bit for bit.' : `The traces part at frame ${div}. The ghost outlines are your original bout.`;
      replay.disabled = false; nudge.disabled = false;
      if (!same) vibrate([20, 30, 40]);
    }
  }
  replay.addEventListener('click', () => { if (!orig) return; ghost = null; begin('replay', orig.log, 'REPLAY · same inputs'); });
  nudge.addEventListener('click', () => {
    if (!orig) return;
    // delay the first input change that actually alters the fight by one frame
    const L = orig.log;
    for (let k = 1; k < L.length; k++) {
      if (L[k] === L[k - 1]) continue;
      const t = L.slice(); t.splice(k, 0, L[k - 1]); t.length = L.length;
      const r = simulate(t);
      if (r.h !== orig.res.h) { ghost = orig.res.pos; begin('replay', t, `INPUT ${k} → ${k + 1}`); return; }
    }
    status.textContent = 'No input change in this bout alters the fight. Fight again and press something.';
  });
  fight.addEventListener('click', () => begin('live', null, 'ROUND 1 · FIGHT'));
  demo.addEventListener('click', () => begin('demo', demoLog(), 'DEMO · ROUND 1'));

  /* ---- input ---- */
  const KEYS = { ArrowLeft: K.L, a: K.L, ArrowRight: K.R, d: K.R, j: K.WHIP, z: K.WHIP, k: K.WAVE, x: K.WAVE, l: K.DASH, c: K.DASH, ' ': K.DASH };
  stage.addEventListener('keydown', e => {
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k) return;
    e.preventDefault(); held |= k;
    if (mode === 'idle' && !e.repeat && e.key !== ' ') begin('live', null, 'ROUND 1 · FIGHT');
  });
  stage.addEventListener('keyup', e => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) held &= ~k; });
  stage.addEventListener('blur', () => { held = 0; });
  pads.querySelectorAll('.du-pad').forEach(b => {
    const k = +b.dataset.k;
    const down = e => { e.preventDefault(); held |= k; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch { /* gone */ } if (mode === 'idle') begin('live', null, 'ROUND 1 · FIGHT'); };
    const up = () => { held &= ~k; b.classList.remove('on'); };
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
    // keyboard on a pad: a tap of the action
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (mode === 'idle') begin('live', null, 'ROUND 1 · FIGHT'); held |= k; setTimeout(() => { held &= ~k; }, 120); } });
  });

  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen && mode !== 'idle') run(); }, { rootMargin: '60px' }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && mode !== 'idle') run(); });
  let rt = 0, lastW = 0;
  new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { const w = stage.clientWidth; if (w && w !== lastW) { lastW = w; size(); draw(); } }, 120); }).observe(stage);
  send.addEventListener('click', async () => {
    if (!orig) return;
    const url = `${location.origin}${location.pathname}#duel=${packLog(orig.log)}`;
    const text = `Flow Arena bench: ${Lrun.textContent.split(' · ').slice(2, 3).join('')}. Same bot, same seed. Beat it.`;
    try {
      if (navigator.share) { await navigator.share({ title: 'A fight from Uranus', text, url }); return; }
      await navigator.clipboard.writeText(url); toast('Fight link copied. Whoever opens it replays this exact bout.');
    } catch (e) {
      if (e?.name === 'AbortError') return;
      status.textContent = `Your fight, as a link: ${url}`;
    }
  });
  async function fromLink() {
    const m = location.hash.match(/^#duel=([A-Za-z0-9_-]{2,2000})$/); if (!m) return;
    let L; try { L = unpackLog(m[1]); } catch (e) { status.textContent = `That fight link is damaged (${e.message}). Fight your own instead.`; return; }
    const res = simulate(L), sealHex = await seal(res.trace);
    rival = { log: L, res, seal: sealHex, a: res.S.p[0].hp, b: res.S.p[1].hp };
    Lch.parentNode.hidden = false;
    Lch.textContent = `incoming: ${res.trace.length} frames · seal ${sealHex ? sealHex.slice(0, 16) : hex8(res.h)} · replaying…`;
    ghost = null; begin('rival', L, 'THEIR FIGHT · REPLAY');
  }
  addEventListener('hashchange', fromLink);
  size(); draw();
  status.textContent = 'Press Fight, a pad, or a key. Ten seconds, Water against an Earth bot.';
  fromLink();
}
