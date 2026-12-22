// Flow Arena, miniature. Fixed 60 Hz simulation with integer frame data, seeded bot, recorded inputs.
// "Replay" re-runs the exact inputs from the same seed and compares a per-frame checksum: the determinism trace.
import { el, loop, fitCanvas, state, toast } from '../core.js';

const W = 640, H = 300, FLOOR = 238;
const MOVES = { orb: { s: 8, r: 14, cd: 24, dmg: 7 }, rock: { s: 14, r: 18, cd: 40, dmg: 10 } };

function rnd(st) { // mulberry32 step on st.seed (pure, state-owned)
  st.seed = (st.seed + 0x6D2B79F5) | 0; let t = st.seed;
  t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function fresh(seed) {
  return { f: 0, seed, over: 0, p: { x: 140, hp: 100, act: '', af: 0, cd: 0, guard: 0 }, b: { x: 500, hp: 100, act: '', af: 0, cd: 0, guard: 0, think: 0, intent: 0 }, shots: [], puddles: [] };
}
// input bits: 1 left, 2 right, 4 orb, 8 guard
function step(st, inp) {
  if (st.over) return;
  st.f++;
  const p = st.p, b = st.b;
  // player
  p.guard = (inp & 8) && !p.act ? 1 : 0;
  if (!p.act && !p.guard) { if (inp & 1) p.x -= 3; if (inp & 2) p.x += 3; }
  if (!p.act && p.cd === 0 && (inp & 4)) { p.act = 'orb'; p.af = 0; }
  // bot (seeded)
  const slow = st.puddles.some(q => Math.abs(q.x - b.x) < q.w / 2) ? 0.5 : 1;
  if (--b.think <= 0) {
    b.think = 12; const r = rnd(st), d = b.x - p.x;
    const incoming = st.shots.some(s => s.o === 0 && s.x < b.x && b.x - s.x < 140);
    if (incoming && r < 0.45) b.guard = 20;
    else if (b.cd === 0 && !b.act && r < 0.4) { b.act = 'rock'; b.af = 0; }
    else b.intent = d > 260 ? -1 : d < 120 ? 1 : (r < 0.5 ? -1 : 1);
  }
  if (b.guard > 0) b.guard--;
  if (!b.act && !b.guard) b.x += b.intent * 2 * slow;
  for (const [f, who] of [[p, 0], [b, 1]]) {
    if (f.cd > 0) f.cd--;
    if (f.act) {
      f.af++;
      const m = MOVES[f.act];
      if (f.af === m.s) st.shots.push(who === 0 ? { o: 0, k: 'orb', x: f.x + 26, y: 176, vx: 7, vy: 0 } : { o: 1, k: 'rock', x: f.x - 26, y: 150, vx: -5, vy: -4 });
      if (f.af >= m.s + m.r) { f.act = ''; f.cd = m.cd; }
    }
  }
  p.x = Math.max(40, Math.min(b.x - 50, p.x)); b.x = Math.min(600, Math.max(p.x + 50, b.x));
  // projectiles
  for (const s of st.shots) {
    s.x += s.vx; s.y += s.vy; if (s.k === 'rock') s.vy += 0.25;
    const tgt = s.o === 0 ? b : p;
    if (!s.dead && Math.abs(s.x - tgt.x) < 24 && s.y > 120 && s.y < FLOOR) {
      s.dead = 1; const m = MOVES[s.k];
      tgt.hp = Math.max(0, tgt.hp - (tgt.guard ? Math.round(m.dmg * 0.2) : m.dmg));
      if (s.k === 'orb') st.puddles.push({ x: tgt.x, w: 70, life: 240 });
    }
    if (s.y > FLOOR || s.x < 0 || s.x > W) { if (!s.dead && s.k === 'orb') st.puddles.push({ x: s.x, w: 50, life: 180 }); s.dead = 1; }
  }
  st.shots = st.shots.filter(s => !s.dead);
  st.puddles = st.puddles.filter(q => --q.life > 0);
  if (p.hp <= 0 || b.hp <= 0) st.over = p.hp <= 0 ? 2 : 1;
}
const sum = st => (st.f * 31 + st.p.x * 7 + st.b.x * 13 + st.p.hp * 101 + st.b.hp * 103 + st.shots.length * 17 + st.puddles.length * 19 + (st.seed >>> 0)) >>> 0;

export default function flow(node) {
  node.append(el('p', { class: 'toy-title', text: 'Flow Arena · mini · Sunset Dojo' }));
  const cv = el('canvas', { style: 'aspect-ratio:640/300', role: 'img', 'aria-label': 'Water fighter on the left, Earth bot on the right' });
  const ro = el('div', { class: 'readout', 'aria-live': 'polite' });
  const btn = (t, bit, label) => el('button', { class: 'tbtn', type: 'button', 'data-bit': bit, 'aria-label': label, text: t });
  const ui = el('div', { class: 'toy-ui' },
    btn('◀', 1, 'Move left'), btn('▶', 2, 'Move right'), btn('Orb', 4, 'Water orb'), btn('Guard', 8, 'Guard'),
    el('button', { class: 'tbtn hot', type: 'button', id: 'fa-new', text: 'New fight' }),
    el('button', { class: 'tbtn', type: 'button', id: 'fa-replay', text: 'Replay (determinism)' }),
    el('span', { text: 'Keys: ← → · Z orb · X guard' }));
  node.append(cv, ui, ro);

  let seed = 20261113, st = fresh(seed), inputs = [], trace = [], replay = null, acc = 0, keys = 0, held = 0;
  const kmap = { ArrowLeft: 1, a: 1, ArrowRight: 2, d: 2, z: 4, j: 4, x: 8, k: 8 };
  node.tabIndex = 0;
  node.addEventListener('keydown', e => { const b = kmap[e.key]; if (b) { keys |= b; e.preventDefault(); } });
  node.addEventListener('keyup', e => { const b = kmap[e.key]; if (b) keys &= ~b; });
  ui.querySelectorAll('[data-bit]').forEach(bt => {
    const bit = +bt.dataset.bit;
    const down = e => { e.preventDefault(); held |= bit; bt.setAttribute('aria-pressed', 'true'); };
    const up = () => { held &= ~bit; bt.setAttribute('aria-pressed', 'false'); };
    bt.addEventListener('pointerdown', down); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => bt.addEventListener(ev, up));
    bt.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { held |= bit; setTimeout(up, 120); } });
  });
  ui.querySelector('#fa-new').addEventListener('click', () => { seed = (seed * 1103515245 + 12345) >>> 0; st = fresh(seed); inputs = []; trace = []; replay = null; node.focus(); });
  ui.querySelector('#fa-replay').addEventListener('click', () => {
    if (!inputs.length) { toast('Fight first, then replay.'); return; }
    replay = { st: fresh(seed), i: 0, ok: true, firstBad: -1 };
  });

  let dust = [];
  const L = loop(cv, (dt) => {
    acc += Math.min(dt, 0.1);
    while (acc >= 1 / 60) {
      acc -= 1 / 60;
      if (replay) {
        if (replay.i < inputs.length) {
          step(replay.st, inputs[replay.i]);
          if (sum(replay.st) !== trace[replay.i]) { if (replay.ok) replay.firstBad = replay.i; replay.ok = false; }
          replay.i++;
        }
      } else if (!st.over) { const inp = keys | held; inputs.push(inp); step(st, inp); trace.push(sum(st)); }
    }
    draw(replay ? replay.st : st);
  }, { always: true });

  function draw(s) {
    const { ctx, w, h } = fitCanvas(cv);
    const k = w / W; ctx.save(); ctx.scale(k, h / H);
    // dojo sunset
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1638'); g.addColorStop(.55, '#d9774a'); g.addColorStop(.75, '#f2b45a'); g.addColorStop(.76, '#3b2418'); g.addColorStop(1, '#1d120c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,220,150,.9)'; ctx.beginPath(); ctx.arc(W / 2, 170, 46, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#1a0f0a'; ctx.fillRect(60, 120, 10, 120); ctx.fillRect(570, 120, 10, 120); ctx.fillRect(40, 112, 560, 10); ctx.fillRect(52, 100, 536, 6);
    ctx.fillStyle = '#2a1a12'; ctx.fillRect(0, FLOOR, W, H - FLOOR);
    for (const q of s.puddles) { ctx.fillStyle = `rgba(79,182,255,${Math.min(.55, q.life / 200)})`; ctx.beginPath(); ctx.ellipse(q.x, FLOOR + 4, q.w / 2, 5, 0, 0, 7); ctx.fill(); }
    fighter(ctx, s.p, '#4fb6ff', '#bfe6ff', 1); fighter(ctx, s.b, '#c08a4a', '#f1d3a4', -1);
    for (const sh of s.shots) {
      if (sh.k === 'orb') { ctx.fillStyle = 'rgba(79,182,255,.25)'; ctx.beginPath(); ctx.arc(sh.x - 10, sh.y, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#bfe6ff'; ctx.beginPath(); ctx.arc(sh.x, sh.y, 9, 0, 7); ctx.fill(); }
      else { ctx.fillStyle = '#8a5a2b'; ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(sh.x / 20); ctx.fillRect(-9, -9, 18, 18); ctx.restore(); }
    }
    // dust when moving
    if (!state.reducedMotion && dust.length < 30 && Math.random() < .2) dust.push({ x: Math.random() * W, y: FLOOR - Math.random() * 120, l: 1 });
    ctx.fillStyle = 'rgba(255,230,190,.5)'; dust = dust.filter(d => (d.l -= .01) > 0); for (const d of dust) { d.y -= .3; ctx.fillRect(d.x, d.y, 2, 2); }
    // HUD
    bar(ctx, 20, 18, s.p.hp, '#4fb6ff', 'PLUTA · WATER'); bar(ctx, W - 220, 18, s.b.hp, '#c08a4a', 'CERES · EARTH (bot)');
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(W / 2 - 60, 14, 120, 22); ctx.fillStyle = '#c6ff3d'; ctx.font = '12px ui-monospace,monospace'; ctx.textAlign = 'center';
    ctx.fillText(`frame ${String(s.f).padStart(5, '0')}`, W / 2, 30);
    if (s.over) { ctx.fillStyle = 'rgba(5,6,10,.6)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fff'; ctx.font = '900 54px system-ui,sans-serif'; ctx.fillText(s.over === 1 ? 'WATER WINS' : 'EARTH WINS', W / 2, 150); ctx.font = '14px ui-monospace,monospace'; ctx.fillText('New fight, or Replay to check the trace', W / 2, 180); }
    ctx.restore();
    const pm = s.p.act ? MOVES[s.p.act] : null;
    ro.innerHTML = replay
      ? (replay.i < inputs.length ? `Replaying ${replay.i}/${inputs.length} frames from seed ${seed}…` : (replay.ok ? `<b>Trace identical:</b> ${inputs.length} frames, same inputs, same seed, same checksum every frame.` : `Trace diverged at frame ${replay.firstBad}. (This should never happen.)`))
      : `Frame data (60 fps, whole frames): <b>orb</b> startup ${MOVES.orb.s}f · recovery ${MOVES.orb.r}f${pm ? ` · now on frame <b>${s.p.af}</b>` : ''} · puddles slow Earth by half.`;
  }
  function fighter(ctx, f, c, light, dir) {
    const x = f.x, y = FLOOR;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 2, 22, 5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.lineCap = 'round';
    const kick = f.act ? Math.sin(Math.min(1, f.af / 10) * Math.PI) * 14 : 0;
    ctx.beginPath(); ctx.moveTo(x - 6, y - 40); ctx.lineTo(x - 12, y); ctx.moveTo(x + 6, y - 40); ctx.lineTo(x + 12, y); ctx.stroke(); // legs (barefoot)
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y - 62, 18, 28, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y - 74); ctx.lineTo(x + dir * (22 + kick), y - 66 - kick / 2); ctx.stroke(); // arm
    ctx.fillStyle = light; ctx.beginPath(); ctx.arc(x, y - 102, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#05060a'; ctx.fillRect(x + dir * 4 - 2, y - 105, 3, 4);
    if (f.guard) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.beginPath(); const a0 = dir > 0 ? 0 : Math.PI; ctx.arc(x + dir * 8, y - 66, 38, a0 - 1.1, a0 + 1.1); ctx.stroke(); }
  }
  function bar(ctx, x, y, hp, c, label) {
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x, y, 200, 12); ctx.fillStyle = c; ctx.fillRect(x, y, 2 * hp, 12);
    ctx.fillStyle = '#fff'; ctx.font = '10px ui-monospace,monospace'; ctx.textAlign = 'left'; ctx.fillText(label, x, y + 26);
  }
  L.kick();
}
