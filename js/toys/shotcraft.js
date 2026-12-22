// Shotcraft, miniature: a real pinhole camera. Lens -> field of view, shot size -> solved distance,
// dolly zoom keeps the bean the same size while the world behind it changes. A small critic judges the frame.
import { el, loop, fitCanvas, state } from '../core.js';

const LENSES = [14, 24, 35, 50, 85, 135, 200];
const RATIOS = { '9:16': 9 / 16, '4:5': 4 / 5, '1:1': 1, '16:9': 16 / 9, '2.39:1': 2.39 };
const SIZES = { ECU: [0.3, 0.86], CU: [0.62, 0.86], MCU: [1.0, 0.82], MS: [1.5, 0.72], LS: [2.2, 0.68], WS: [3.8, 0.7], EWS: [9, 1.4] };
const ANGLES = { "eye level": [0, 0], high: [25, 0], low: [-14, 0], "worm's-eye": [-38, 0], "bird's-eye": [62, 0], 'top-down': [88, 0], dutch: [0, 18] };
const GOLD = [
  ['tip hat', 'invented: the bean greets the audience before it says a word'],
  ['wave', 'invented: a wave at the lens breaks the fourth wall for one beat'],
  ['squash', 'invented: a squash on landing sells weight without a body'],
  ['hat bob', 'running gag: the hat reacts a beat late, every time'],
];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rad = d => d * Math.PI / 180;

function hull(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && c(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && c(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

export default function shotcraft(node) {
  node.append(el('p', { class: 'toy-title', text: 'Shotcraft · grey draft' }));
  const cv = el('canvas', { style: 'aspect-ratio:16/10', role: 'img', 'aria-label': 'A bean actor framed by a virtual camera' });
  const sel = (id, opts, val, label) => el('label', {}, label, (() => { const s = el('select', { id }); for (const o of opts) s.append(el('option', { value: o, text: o + (id === 'sc-lens' ? ' mm' : '') })); s.value = val; return s; })());
  const ui = el('div', { class: 'toy-ui' },
    sel('sc-lens', LENSES, 35, 'Lens'), sel('sc-ratio', Object.keys(RATIOS), '2.39:1', 'Ratio'),
    sel('sc-size', Object.keys(SIZES), 'MS', 'Shot'), sel('sc-angle', Object.keys(ANGLES), 'eye level', 'Angle'));
  const ui2 = el('div', { class: 'toy-ui' },
    el('button', { class: 'tbtn hot', type: 'button', id: 'sc-dz', text: 'Dolly zoom' }),
    el('label', {}, 'Vertigo', el('input', { type: 'range', id: 'sc-dzr', min: 0, max: 100, value: 0, 'aria-label': 'Dolly zoom amount' })),
    el('button', { class: 'tbtn', type: 'button', id: 'sc-orbit', 'aria-pressed': 'false', text: 'Orbit' }),
    el('button', { class: 'tbtn', type: 'button', id: 'sc-gold', text: 'Gold dust' }));
  const ro = el('div', { class: 'readout', 'aria-live': 'polite' });
  node.append(cv, ui, ui2, ro);
  const $ = s => node.querySelector(s);

  let az = 0.35, orbit = false, dz = 0, dzPlay = 0, gesture = null, gT = 0, frameNo = 0, lastVerdict = '';
  const dzRange = $('#sc-dzr');
  $('#sc-orbit').addEventListener('click', e => { orbit = !orbit; e.currentTarget.setAttribute('aria-pressed', String(orbit)); L.kick(); });
  $('#sc-dz').addEventListener('click', () => { dzPlay = dzPlay ? 0 : 1; if (dzPlay) { $('#sc-size').value = 'MS'; $('#sc-angle').value = 'eye level'; } L.kick(); });
  dzRange.addEventListener('input', () => { dz = dzRange.value / 100; dzPlay = 0; L.kick(); });
  $('#sc-gold').addEventListener('click', () => { gesture = GOLD[Math.floor(Math.random() * GOLD.length)]; gT = 0; L.kick(); });
  ['#sc-lens', '#sc-ratio', '#sc-size', '#sc-angle'].forEach(s => $(s).addEventListener('change', () => { if (s === '#sc-lens') { dz = 0; dzRange.value = 0; } L.kick(); }));
  // drag to orbit
  let dragX = null;
  cv.addEventListener('pointerdown', e => { dragX = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (dragX != null) { az -= (e.clientX - dragX) * 0.01; dragX = e.clientX; L.kick(); } });
  cv.addEventListener('pointerup', () => { dragX = null; });

  const L = loop(cv, (dt) => {
    frameNo++;
    if (orbit) az += dt * 0.35;
    if (dzPlay) { dzPlay += dt * 0.5; dz = 0.5 - 0.5 * Math.cos(dzPlay * Math.PI * 0.8); dzRange.value = Math.round(dz * 100); }
    if (gesture) { gT += dt; if (gT > 2.2) gesture = null; }
    render();
  });

  function render() {
    const { ctx, w, h } = fitCanvas(cv);
    const ratio = RATIOS[$('#sc-ratio').value];
    const sizeKey = $('#sc-size').value, [frameH, lookY] = SIZES[sizeKey];
    const [elev, roll] = ANGLES[$('#sc-angle').value];
    // frame rect inside canvas (letterbox / pillarbox)
    let fw = w - 16, fh = fw / ratio; if (fh > h - 16) { fh = h - 16; fw = fh * ratio; }
    const fx = (w - fw) / 2, fy = (h - fh) / 2;
    // lens: base focal, or dolly-zoom interpolation 24mm -> 135mm (log)
    let focal = +$('#sc-lens').value;
    if (dz > 0) focal = Math.exp(Math.log(24) + (Math.log(135) - Math.log(24)) * dz);
    const longFov = 2 * Math.atan(18 / focal);
    const fovV = ratio >= 1 ? 2 * Math.atan(Math.tan(longFov / 2) / ratio) : longFov;
    const dist = (frameH / 2) / Math.tan(fovV / 2);
    const T = [0, lookY, 0];
    let C = [T[0] + dist * Math.sin(az) * Math.cos(rad(elev)), T[1] + dist * Math.sin(rad(elev)), T[2] + dist * Math.cos(az) * Math.cos(rad(elev))];
    if (C[1] < 0.06) C[1] = 0.06;
    const f = norm(sub(T, C));
    const upRef = Math.abs(f[1]) > 0.98 ? [Math.sin(az + Math.PI), 0, Math.cos(az + Math.PI)] : [0, 1, 0];
    let r = norm(cross(f, upRef)), u = cross(r, f);
    if (roll) { const c = Math.cos(rad(roll)), s = Math.sin(rad(roll)); const r2 = r.map((v, i) => v * c + u[i] * s), u2 = u.map((v, i) => u[i] * c - r[i] * s); r = r2; u = u2; }
    const F = (fh / 2) / Math.tan(fovV / 2), cx = fx + fw / 2, cy = fy + fh / 2, NEAR = 0.05;
    const cam = P => { const v = sub(P, C); return [dot(v, r), dot(v, u), dot(v, f)]; };
    const scr = q => [cx + q[0] / q[2] * F, cy - q[1] / q[2] * F];
    const proj = P => { const q = cam(P); return q[2] < NEAR ? null : [...scr(q), q[2]]; };
    const seg = (A, B) => { let a = cam(A), b = cam(B); if (a[2] < NEAR && b[2] < NEAR) return null; if (a[2] < NEAR) { const t = (NEAR - a[2]) / (b[2] - a[2]); a = a.map((v, i) => v + (b[i] - v) * t); } if (b[2] < NEAR) { const t = (NEAR - b[2]) / (a[2] - b[2]); b = b.map((v, i) => v + (a[i] - v) * t); } return [scr(a), scr(b)]; };

    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.beginPath(); ctx.rect(fx, fy, fw, fh); ctx.clip();
    // sky + horizon
    const hz = proj([C[0] + f[0] * 1000, 0, C[2] + f[2] * 1000]);
    const g = ctx.createLinearGradient(0, fy, 0, fy + fh); g.addColorStop(0, '#2b3442'); g.addColorStop(1, '#5d6b78');
    ctx.fillStyle = g; ctx.fillRect(fx, fy, fw, fh);
    // far disc (shows dolly-zoom compression)
    const D = proj([0, 7, -90]); if (D) { ctx.fillStyle = '#9fe3dc'; ctx.globalAlpha = .85; ctx.beginPath(); ctx.arc(D[0], D[1], 11 * F / D[2], 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    // ground
    ctx.strokeStyle = 'rgba(220,230,235,.22)'; ctx.lineWidth = 1;
    for (let i = -14; i <= 14; i++) for (const [A, B] of [[[i, 0, -40], [i, 0, 14]], [[-14, 0, i * 3 - 13], [14, 0, i * 3 - 13]]]) { const s = seg(A, B); if (s) { ctx.beginPath(); ctx.moveTo(...s[0]); ctx.lineTo(...s[1]); ctx.stroke(); } }
    void hz;
    // objects sorted by depth: pillars + bean
    const pillars = [[-2.6, -3.5], [3.2, -5.5], [-5.5, -11], [6, -14], [-1.8, -19], [2.6, -27], [-8, -30], [9, -38]].map(([x, z]) => ({ x, z, d: cam([x, 1.5, z])[2] }));
    const objs = pillars.concat([{ bean: 1, d: cam([0, .6, 0])[2] }]).sort((a, b) => b.d - a.d);
    let bbox = null;
    for (const o of objs) {
      if (o.bean) bbox = drawBean(ctx, proj, F, C);
      else { const a = proj([o.x, 0, o.z]), b = proj([o.x, 3.2, o.z]); if (a && b) { const wpx = 0.35 * F / ((a[2] + b[2]) / 2); ctx.fillStyle = '#20262f'; ctx.fillRect(Math.min(a[0], b[0]) - wpx / 2, Math.min(a[1], b[1]), wpx + Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); } }
    }
    // thirds + HUD burn-in
    ctx.strokeStyle = 'rgba(198,255,61,.18)'; ctx.beginPath();
    for (const t of [1 / 3, 2 / 3]) { ctx.moveTo(fx + fw * t, fy); ctx.lineTo(fx + fw * t, fy + fh); ctx.moveTo(fx, fy + fh * t); ctx.lineTo(fx + fw, fy + fh * t); } ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(198,255,61,.6)'; ctx.strokeRect(fx + .5, fy + .5, fw - 1, fh - 1);
    const fs = Math.max(9, Math.min(12, fw / 50)); ctx.font = `${fs}px ui-monospace,monospace`; ctx.fillStyle = '#c6ff3d'; ctx.textAlign = 'left';
    ctx.fillText(`${focal.toFixed(0)}mm · ${$('#sc-ratio').value} · ${sizeKey} · ${$('#sc-angle').value}`, fx + 8, fy + fs + 6);
    ctx.fillText(`d=${dist.toFixed(2)}m · vfov ${(fovV * 180 / Math.PI).toFixed(1)}°`, fx + 8, fy + fh - 8);
    ctx.textAlign = 'right'; const tc = frameNo; ctx.fillStyle = '#e07a4f';
    ctx.fillText(`● ${String(Math.floor(tc / 1440) % 60).padStart(2, '0')}:${String(Math.floor(tc / 24) % 60).padStart(2, '0')}:${String(tc % 24).padStart(2, '0')}`, fx + fw - 8, fy + fs + 6);
    // critic
    const v = critic(bbox, { fx, fy, fw, fh }, sizeKey, focal, roll);
    if (gesture) { ctx.textAlign = 'left'; ctx.fillStyle = '#e5aa42'; ctx.fillText(`gold dust: ${gesture[0]}`, fx + 8, fy + fh - 8 - fs * 1.5); }
    const html = `<b>Critic:</b> ${v}${gesture ? `<br><b>Gold dust:</b> ${gesture[0]}, ${gesture[1]}` : ''}`;
    if (html !== lastVerdict) { ro.innerHTML = html; lastVerdict = html; }
  }

  function drawBean(ctx, proj, F, C) {
    const t = gesture ? gT : 0, gname = gesture?.[0];
    const squash = gname === 'squash' ? 1 - 0.18 * Math.sin(Math.min(1, t / 0.6) * Math.PI) : 1;
    const pts = [];
    const add = p => { if (p) pts.push([p[0], p[1]]); return p; };
    // legs + boots
    ctx.strokeStyle = '#1c2029'; ctx.lineCap = 'round';
    for (const sx of [-0.14, 0.14]) {
      const a = proj([sx, .32 * squash, 0]), b = add(proj([sx * 1.2, 0.04, 0]));
      if (a && b) { ctx.lineWidth = Math.max(1, .05 * F / a[2]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.fillStyle = '#1c2029'; ctx.beginPath(); ctx.ellipse(b[0], b[1], .09 * F / b[2], .05 * F / b[2], 0, 0, 7); ctx.fill(); }
    }
    // body capsule as stacked spheres
    const R = .38;
    for (let y = .3; y <= 1.0; y += .05) {
      const p = add(proj([0, y * squash + (1 - squash) * .3, 0])); if (!p) continue;
      const rr = R * F / p[2];
      const gr = ctx.createRadialGradient(p[0] - rr * .35, p[1] - rr * .4, rr * .1, p[0], p[1], rr);
      gr.addColorStop(0, '#d6f5f0'); gr.addColorStop(1, '#6fb7b1');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p[0], p[1], rr, 0, 7); ctx.fill();
      pts.push([p[0], p[1] - rr], [p[0] - rr, p[1]], [p[0] + rr, p[1]]);
    }
    // eyes (front faces +z)
    const facing = (C[2]) > 0 || Math.abs(C[0]) < C[2] * 3;
    if (C[2] > -0.2 && facing) for (const sx of [-0.12, 0.12]) { const e = proj([sx, .86 * squash, .34]); if (e) { ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.ellipse(e[0], e[1], .035 * F / e[2], .055 * F / e[2], 0, 0, 7); ctx.fill(); } }
    // arms
    const wave = gname === 'wave' ? Math.sin(t * 12) * .12 : 0;
    const hands = gname === 'wave' ? [[-.62, .45], [.55 + wave, 1.1]] : gname === 'tip hat' && t < 1.4 ? [[-.62, .45], [.2, 1.12]] : [[-.62, .45], [.62, .45]];
    ctx.strokeStyle = '#1c2029';
    [[-.36, .62], [.36, .62]].forEach(([sx, sy], i) => { const a = proj([sx, sy * squash, 0]), b = add(proj([hands[i][0], hands[i][1], .05])); if (a && b) { ctx.lineWidth = Math.max(1, .045 * F / a[2]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.fillStyle = '#f2efe6'; ctx.beginPath(); ctx.arc(b[0], b[1], .06 * F / b[2], 0, 7); ctx.fill(); } });
    // hat (brim + crown hull)
    const lift = gname === 'tip hat' && t < 1.4 ? .12 * Math.sin(t / 1.4 * Math.PI) : gname === 'hat bob' ? .08 * Math.abs(Math.sin(t * 6)) : 0;
    const top = 1.02 * squash + lift;
    const ring = (y, r) => Array.from({ length: 18 }, (_, i) => proj([Math.cos(i / 18 * 6.283) * r, y, Math.sin(i / 18 * 6.283) * r])).filter(Boolean).map(p => [p[0], p[1]]);
    const brim = ring(top, .44), crown = hull(ring(top, .26).concat(ring(top + .26, .24)));
    ctx.fillStyle = '#1a1f2b';
    for (const poly of [hull(brim), crown]) { if (poly.length > 2) { ctx.beginPath(); ctx.moveTo(...poly[0]); for (const p of poly) ctx.lineTo(...p); ctx.closePath(); ctx.fill(); pts.push(...poly); } }
    if (!pts.length) return null;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }

  function critic(b, fr, size, focal, roll) {
    if (!b || b.x1 < fr.fx || b.x0 > fr.fx + fr.fw || b.y1 < fr.fy || b.y0 > fr.fy + fr.fh) return 'Where is the actor? The camera is looking at nothing.';
    const head = (b.y0 - fr.fy) / fr.fh, cxo = ((b.x0 + b.x1) / 2 - (fr.fx + fr.fw / 2)) / fr.fw;
    const notes = [];
    if ((size === 'CU' || size === 'ECU') && focal <= 24) notes.push(`a ${Math.round(focal)} mm lens this close bloats the face. Try 85 mm.`);
    if (size === 'ECU') notes.push('the hat is cropped on purpose; extreme close-ups are about the eyes.');
    else if (head < 0.015 && ['MCU', 'MS', 'LS'].includes(size)) notes.push('no headroom: the hat touches the frame. Tilt down or pull back.');
    if (Math.abs(cxo) > 0.3) notes.push('the bean is pushed to the edge with nothing to look at.');
    if (roll) notes.push('dutch angle: fine for an uneasy beat. State the intent in the shot list.');
    if (size === 'EWS' && focal > 85) notes.push('an extreme wide on a long lens flattens the world. Intended?');
    return notes.length ? notes.map(n => n[0].toUpperCase() + n.slice(1)).join(' ') : `PASS. ${size} on ${Math.round(focal)} mm, a camera operator would ship this.`;
  }
  L.kick();
}
