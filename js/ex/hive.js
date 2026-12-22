// The hive: how David's agents pass work. Lanes and rules come from his EMLUX READMEs.
import { el, loop, fitCanvas, rng, state } from '../core.js';

const NODES = [
  { id: 'david', label: 'David', sub: 'human sign-off', c: '#e07a4f', r: 16, rule: 'No push to the main product branches without David\'s explicit sign-off.' },
  { id: 'protocol', label: 'emlux-protocol', sub: 'boot + shutdown', c: '#c6ff3d', r: 13, rule: 'Every session starts by reading PROTOCOL.md and pledging the quality policy.' },
  { id: 'pm', label: 'Emlux-PM', sub: 'handoff + THREAD.md', c: '#c6ff3d', r: 13, rule: 'Append-only logs. THREAD.md IDs are a pure odometer: grep the real tail first.' },
  { id: 'brain', label: 'braincells', sub: 'shared memory', c: '#9fe3dc', r: 12, rule: 'Every note carries confidence, source, last_verified, owner, supersedes.' },
  { id: 'claude1', label: 'Claude-1', sub: 'PM · storefront', c: '#e5aa42', r: 10, rule: 'Lane: storefront and project management.' },
  { id: 'claude2', label: 'Claude-2', sub: 'Emlux-beta', c: '#e5aa42', r: 10, rule: 'Lane: the beta app.' },
  { id: 'docs', label: 'Claude', sub: 'docs-integrity', c: '#e5aa42', r: 10, rule: 'Claims are not verification. Read before writing, every single time.' },
  { id: 'assets', label: 'Claude', sub: 'asset-pipeline', c: '#e5aa42', r: 10, rule: 'No fabricated realism. Every asset gets a provenance entry.' },
  { id: 'kimi', label: 'Kimi', sub: 'quality lane', c: '#4fb6ff', r: 10, rule: 'GOD-LEVEL: verified claims only, build and lint must pass.' },
  { id: 'replit', label: 'Replit', sub: 'Emlux v1', c: '#b48cff', r: 10, rule: 'Full app from a complete spec.' },
  { id: 'manus', label: 'Manus', sub: 'research', c: '#ff8fb1', r: 10, rule: 'Research and quick lookups.' },
];
const EDGES = [['protocol', 'claude1'], ['protocol', 'claude2'], ['protocol', 'docs'], ['protocol', 'assets'], ['protocol', 'kimi'], ['protocol', 'replit'], ['protocol', 'manus'],
  ['pm', 'claude1'], ['pm', 'claude2'], ['pm', 'docs'], ['pm', 'assets'], ['pm', 'kimi'], ['pm', 'david'], ['brain', 'pm'], ['brain', 'docs'], ['brain', 'kimi'], ['kimi', 'claude2'], ['assets', 'claude1'], ['manus', 'brain']];
const MSGS = ['handoff', 'finding', 'PR proposal', 'verification', 'checkpoint', 'research report', 'fixed?'];

export default function hive(node) {
  node.append(el('p', { class: 'toy-title', text: 'The hive · drag the agents' }));
  const cv = el('canvas', { style: 'height:420px', role: 'img', 'aria-label': 'Graph of AI agents and coordination repos passing messages' });
  const pick = el('select', { 'aria-label': 'Inspect an agent or repo' }); NODES.forEach(n => pick.append(el('option', { value: n.id, text: `${n.label} · ${n.sub}` })));
  const ro = el('div', { class: 'readout', 'aria-live': 'polite' });
  node.append(cv, el('div', { class: 'toy-ui' }, el('label', {}, 'Inspect', pick)), ro);
  const R = rng(7);
  const nodes = NODES.map((n, i) => ({ ...n, x: .5 + Math.cos(i * 2.4) * .3 * (.4 + R() * .6), y: .5 + Math.sin(i * 2.4) * .3 * (.4 + R() * .6), vx: 0, vy: 0, fx: 0, fy: 0 }));
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  const edges = EDGES.map(([a, b]) => [byId[a], byId[b]]);
  let flash = [], packets = [], sel = null, drag = null, W = 1, H = 1, t = 0, spawn = 0;
  const show = n => { sel = n; pick.value = n.id; ro.innerHTML = `<b>${n.label}</b> · ${n.sub}: ${n.rule}`; L.kick(); };
  pick.addEventListener('change', () => show(byId[pick.value]));
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / W, (e.clientY - r.top) / H]; };
  cv.addEventListener('pointerdown', e => { const [x, y] = at(e); let best = null, bd = 1e9; for (const n of nodes) { const d = Math.hypot((n.x - x) * W, (n.y - y) * H); if (d < bd) { bd = d; best = n; } } if (best && bd < 40) { drag = best; show(best); cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', e => { if (drag) { const [x, y] = at(e); drag.x = x; drag.y = y; L.kick(); } });
  cv.addEventListener('pointerup', () => { drag = null; });

  // forces, in pixels, fixed step (stable at any frame rate). Labels are wide, so horizontal
  // closeness counts more than vertical: nodes spread sideways until their names stop colliding.
  function step() {
    const rest = Math.min(W, H) * 0.34, K = W < 520 ? 5200 : 7800;
    for (const a of nodes) {
      a.fx = (W / 2 - a.x * W) * 0.003; a.fy = (H / 2 - a.y * H) * 0.006;
      for (const b of nodes) if (a !== b) { const dx = (a.x - b.x) * W, dy = (a.y - b.y) * H, ex = dx * .55, ey = dy * 1.1, d2 = Math.max(ex * ex + ey * ey, 100), d = Math.sqrt(dx * dx + dy * dy) || 1, f = K / d2; a.fx += dx / d * f; a.fy += dy / d * f; }
    }
    for (const [a, b] of edges) { const dx = (b.x - a.x) * W, dy = (b.y - a.y) * H, d = Math.hypot(dx, dy) || 1, f = (d - rest) * 0.004; a.fx += dx / d * f * d * 0.1; a.fy += dy / d * f * d * 0.1; b.fx -= dx / d * f * d * 0.1; b.fy -= dy / d * f * d * 0.1; }
    for (const n of nodes) { if (n === drag) { n.vx = n.vy = 0; continue; } n.vx = (n.vx + Math.max(-4, Math.min(4, n.fx))) * .8; n.vy = (n.vy + Math.max(-4, Math.min(4, n.fy))) * .8; n.x = Math.min(.92, Math.max(.08, n.x + n.vx / W)); n.y = Math.min(.86, Math.max(.1, n.y + n.vy / H)); }
  }
  // settle before the first frame, so the hive opens already arranged (and lean phones skip the shuffle)
  { const r = cv.getBoundingClientRect(); W = Math.max(280, r.width); H = Math.max(240, r.height); for (let i = 0; i < 420; i++) step(); }

  const L = loop(cv, dt => {
    t += dt;
    step();
    // packets
    spawn -= dt; if (spawn <= 0 && !state.reducedMotion) { spawn = .45; const e = edges[Math.floor(Math.random() * edges.length)], dir = Math.random() < .5; packets.push({ a: dir ? e[0] : e[1], b: dir ? e[1] : e[0], p: 0, m: MSGS[Math.floor(Math.random() * MSGS.length)] }); }
    for (const p of packets) p.p += dt * .55;
    packets = packets.filter(p => {
      if (p.p < 1) return true;
      if (p.m === 'fixed?' && (p.b.id === 'kimi' || p.b.id === 'docs')) flash.push({ x: p.b.x, y: p.b.y, life: 1.6, text: 'rejected: reproduce it first' });
      return false;
    });
    for (const f of flash) f.life -= dt; flash = flash.filter(f => f.life > 0);
    draw();
  });
  function draw() {
    const fc = fitCanvas(cv, 1.5), ctx = fc.ctx; W = fc.w; H = fc.h;
    ctx.fillStyle = '#05070c'; ctx.fillRect(0, 0, W, H);
    ctx.lineWidth = 1;
    for (const [a, b] of edges) { ctx.strokeStyle = sel && (a === sel || b === sel) ? 'rgba(198,255,61,.6)' : 'rgba(159,227,220,.14)'; ctx.beginPath(); ctx.moveTo(a.x * W, a.y * H); ctx.lineTo(b.x * W, b.y * H); ctx.stroke(); }
    ctx.font = '10px ui-monospace,monospace'; ctx.textAlign = 'center';
    for (const p of packets) { const x = (p.a.x + (p.b.x - p.a.x) * p.p) * W, y = (p.a.y + (p.b.y - p.a.y) * p.p) * H; ctx.fillStyle = p.m === 'fixed?' ? '#e07a4f' : '#c6ff3d'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); if (W > 420) { ctx.fillStyle = 'rgba(233,241,239,.55)'; ctx.fillText(p.m, x, y - 7); } }
    for (const n of nodes) {
      ctx.fillStyle = n.c; ctx.globalAlpha = sel && sel !== n ? .7 : 1; ctx.beginPath(); ctx.arc(n.x * W, n.y * H, n.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      if (n === sel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(n.x * W, n.y * H, n.r + 5, 0, 7); ctx.stroke(); }
      // names stay inside the frame even when a node sits near its edge
      const lx = (t, f) => { ctx.font = f; const w = ctx.measureText(t).width / 2 + 4; return Math.min(W - w, Math.max(w, n.x * W)); };
      ctx.fillStyle = '#e9f1ef'; ctx.fillText(n.label, lx(n.label, '600 11px ui-monospace,monospace'), n.y * H + n.r + 13);
      ctx.fillStyle = '#6b7884'; ctx.fillText(n.sub, lx(n.sub, '10px ui-monospace,monospace'), n.y * H + n.r + 25);
    }
    for (const f of flash) { ctx.fillStyle = `rgba(224,122,79,${Math.min(1, f.life)})`; ctx.font = '700 11px ui-monospace,monospace'; ctx.fillText(f.text, f.x * W, f.y * H - 22); }
  }
  ro.innerHTML = 'Orange packets claim “fixed?”. When they reach a quality lane they bounce: <b>claims are not verification</b>. Drag or inspect any node.';
  L.kick();
}
