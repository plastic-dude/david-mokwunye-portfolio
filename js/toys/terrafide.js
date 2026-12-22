// Terrafide, miniature: walk a farm boundary on a synthetic map, screen it against a 2020 forest baseline,
// and seal the result in a Farm Passport with a real SHA-256 hash (WebCrypto).
import { el, loop, fitCanvas, rng, sha256, state } from '../core.js';

const N = 96, CELL_M = 12; // grid cells, metres per cell (synthetic)

function makeMap(seed) {
  const R = rng(seed), g = new Float32Array(N * N);
  const pts = Array.from({ length: 9 }, () => [R() * N, R() * N, 8 + R() * 18]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0; for (const [px, py, r] of pts) v += Math.exp(-((x - px) ** 2 + (y - py) ** 2) / (r * r));
    v += (R() - .5) * .25; g[y * N + x] = v;
  }
  const forest = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) forest[i] = g[i] > .62 ? 1 : 0;
  // a river
  const river = []; let rx = R() * N * .3 + N * .1; for (let y = 0; y < N; y++) { rx += Math.sin(y / 9) * .9 + (R() - .5); river.push(rx); }
  return { forest, river };
}

function inPoly(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export default function terrafide(node) {
  node.append(el('p', { class: 'toy-title', text: 'Terrafide · walk · screen · seal' }));
  const cv = el('canvas', { style: 'aspect-ratio:1/1;max-height:520px;cursor:crosshair', role: 'img', 'aria-label': 'Synthetic satellite map. Tap to walk a farm boundary.' });
  const ui = el('div', { class: 'toy-ui' },
    el('button', { class: 'tbtn', type: 'button', text: 'Undo', onclick: () => { pts.pop(); result = null; L.kick(); status(); } }),
    el('button', { class: 'tbtn', type: 'button', text: 'Sample plot', onclick: sample }),
    el('button', { class: 'tbtn hot', type: 'button', text: 'Close & screen', onclick: screen }),
    el('button', { class: 'tbtn', type: 'button', text: 'New map', onclick: () => { seed++; map = makeMap(seed); pts = []; result = null; L.kick(); status(); } }));
  const ro = el('div', { class: 'readout', 'aria-live': 'polite' });
  const passport = el('div', { style: 'display:none;padding:12px;border-top:1px solid rgba(159,227,220,.16);font:12px ui-monospace,monospace;gap:12px;align-items:center' });
  node.append(cv, ui, ro, passport);

  let seed = 2020, map = makeMap(seed), pts = [], result = null, walker = 0;
  const toGrid = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * N, (e.clientY - r.top) / r.height * N]; };
  cv.addEventListener('pointerdown', e => { if (result) { pts = []; result = null; } pts.push(toGrid(e).map(v => +v.toFixed(2))); status(); L.kick(); });

  function sample() {
    // pick the candidate centre with the least 2020 forest around it, so the sample shows a clean plot
    const R = rng(seed * 7); let best = null, bestF = 1e9;
    for (let k = 0; k < 40; k++) {
      const cx = 18 + R() * (N - 36), cy = 18 + R() * (N - 36); let f = 0;
      for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (x * x + y * y <= 144) f += map.forest[(Math.round(cy) + y) * N + Math.round(cx) + x] || 0;
      if (f < bestF) { bestF = f; best = [cx, cy]; }
    }
    const [cx, cy] = best;
    pts = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.283, r = 7 + R() * 4; return [+(cx + Math.cos(a) * r).toFixed(2), +(cy + Math.sin(a) * r).toFixed(2)]; });
    result = null; status(); L.kick();
  }
  function status() { if (!result) ro.innerHTML = pts.length < 3 ? `Tap the map to walk the boundary: <b>${pts.length}</b> GPS points. At least 3.` : `<b>${pts.length}</b> points walked. Close & screen when ready.`; }

  async function screen() {
    if (pts.length < 3) { ro.innerHTML = 'Walk at least three points first.'; return; }
    let cells = 0, forestCells = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inPoly(x + .5, y + .5, pts)) { cells++; if (map.forest[y * N + x]) forestCells++; }
    const ha = cells * CELL_M * CELL_M / 10000, pct = cells ? forestCells / cells * 100 : 0;
    const verdict = pct < 1 ? 'PASS: no overlap with 2020 forest' : pct < 5 ? 'REVIEW: small overlap, send a re-walk' : 'FAIL: overlaps 2020 forest';
    const doc = { passport: `TF-${String(seed).slice(-2)}${String(Math.round(ha * 100)).padStart(4, '0')}`, crop: 'cocoa', boundary: pts, area_ha: +ha.toFixed(2), baseline: 'EU 2020 forest (synthetic demo layer)', forest_overlap_pct: +pct.toFixed(2), verdict, walked_at: new Date().toISOString().slice(0, 10) };
    const hash = await sha256(JSON.stringify(doc));
    result = { ...doc, hash };
    ro.innerHTML = `<b>${verdict}</b> · ${ha.toFixed(2)} ha · forest overlap ${pct.toFixed(1)}%`;
    showPassport(result); L.kick();
  }
  function showPassport(r) {
    passport.style.display = 'flex'; passport.innerHTML = '';
    const q = el('canvas', { width: 96, height: 96, style: 'width:96px;height:96px;image-rendering:pixelated;flex:none;background:#fff;border-radius:6px', 'aria-label': 'Passport glyph from the hash' });
    const c = q.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 96, 96); c.fillStyle = '#0a2a1a';
    if (r.hash) { const bits = r.hash.split('').map(h => parseInt(h, 16).toString(2).padStart(4, '0')).join(''); for (let y = 0; y < 10; y++) for (let x = 0; x < 5; x++) if (bits[y * 5 + x] === '1') { c.fillRect(8 + x * 8, 8 + y * 8, 8, 8); c.fillRect(8 + (9 - x) * 8, 8 + y * 8, 8, 8); } }
    passport.append(q, el('div', {}, el('div', { style: 'color:#c6ff3d', text: `Farm Passport ${r.passport}` }), el('div', { text: `${r.area_ha} ha · ${r.verdict}` }), el('div', { style: 'color:#9aa8b3;word-break:break-all', text: `sha256 ${r.hash || '(needs https)'}` }), el('div', { style: 'color:#6b7884', text: 'Change one GPS point and the hash changes completely.' })));
  }

  const forestImg = document.createElement('canvas'); forestImg.width = N; forestImg.height = N;
  let lastSeed = -1;
  const L = loop(cv, dt => { walker += dt; draw(); });
  function draw() {
    const { ctx, w, h } = fitCanvas(cv, 1.5), k = w / N;
    if (lastSeed !== seed) {
      lastSeed = seed; const c = forestImg.getContext('2d'), img = c.createImageData(N, N), R = rng(seed + 1);
      for (let i = 0; i < N * N; i++) { const f = map.forest[i], n = R() * 18; img.data.set(f ? [22 + n, 70 + n, 34 + n, 255] : [120 + n, 128 + n, 70 + n, 255], i * 4); }
      c.putImageData(img, 0, 0);
    }
    ctx.imageSmoothingEnabled = false; ctx.drawImage(forestImg, 0, 0, w, h);
    ctx.strokeStyle = '#3a6f8f'; ctx.lineWidth = k * 1.6; ctx.beginPath(); map.river.forEach((x, y) => y ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, 0)); ctx.stroke();
    if (pts.length) {
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k));
      if (result || pts.length > 2) ctx.closePath();
      ctx.fillStyle = result ? (result.forest_overlap_pct < 1 ? 'rgba(198,255,61,.25)' : 'rgba(224,122,79,.35)') : 'rgba(255,255,255,.08)'; ctx.fill();
      ctx.setLineDash([6, 4]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
      pts.forEach(([x, y], i) => { ctx.fillStyle = i === 0 ? '#c6ff3d' : '#fff'; ctx.beginPath(); ctx.arc(x * k, y * k, 4, 0, 7); ctx.fill(); });
      if (pts.length > 1 && !state.reducedMotion) { // the field agent walking the boundary
        const loopPts = pts.concat([pts[0]]), segs = loopPts.length - 1, tt = (walker * .25) % 1 * segs, i = Math.floor(tt), f = tt - i;
        const [ax, ay] = loopPts[i], [bx, by] = loopPts[i + 1]; ctx.fillStyle = '#e5aa42'; ctx.beginPath(); ctx.arc((ax + (bx - ax) * f) * k, (ay + (by - ay) * f) * k, 5, 0, 7); ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(5,6,10,.7)'; ctx.fillRect(w - 150, h - 26, 146, 22); ctx.fillStyle = '#e9f1ef'; ctx.font = '11px ui-monospace,monospace'; ctx.textAlign = 'left';
    ctx.fillText(`■ forest 2020  ■ farmland`, w - 144, h - 11);
    ctx.fillStyle = 'rgba(22,70,34,1)'; ctx.fillRect(w - 144, h - 20, 7, 7); ctx.fillStyle = 'rgba(120,128,70,1)'; ctx.fillRect(w - 64, h - 20, 7, 7);
  }
  status(); L.kick();
}
