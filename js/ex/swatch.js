// Stitch & Scale, knitted: the front panel for one size, at the gauge typed into the grader above.
// Width in stitches is the grader's own result (the EMLUX additive rule, rounded to the repeat),
// so the swatch can never disagree with the table. Each row is one fill of a tiled stitch pattern,
// knitted from the hem up; changing size unravels the rows and knits the new width.
import { $, $$, el, state } from '../core.js';
import { SIZES, grade } from './grading-engine.js';

const CM_TALL = 40;

export default function swatch(node) {
  const ex = document.getElementById('ex-stitch');
  const read = () => {
    const g = Math.max(4, +$('#ss-gauge', ex || document)?.value || 20);
    const base = $('#ss-base', ex || document)?.value || 'M';
    const fin = Math.max(40, +$('#ss-fin', ex || document)?.value || 102);
    const rep = Math.max(1, +$('#ss-rep', ex || document)?.value | 0 || 4);
    const fb = ex && $$('[data-factor]', ex).find(b => b.getAttribute('aria-pressed') === 'true');
    const factor = fb ? +fb.dataset.factor : .5;
    return { gauge: g, base, baseFinished: factor === .5 ? fin / 2 : fin, factor, repeat: rep };
  };
  const cv = el('canvas', { class: 'sw-cv', role: 'img', 'aria-label': 'Knitted front panel' });
  const label = el('p', { class: 'sw-label', 'aria-live': 'polite' });
  const chips = el('div', { class: 'sw-chips', role: 'group', 'aria-label': 'Size to knit' });
  const btns = SIZES.map(s => el('button', { type: 'button', class: 'sw-chip', 'aria-pressed': 'false', text: s }));
  chips.append(...btns);
  node.append(chips, el('div', { class: 'sw-frame' }, cv), label);

  const anim = state.tier > 0 && !state.reducedMotion, lean = state.tier <= 1;
  let ctx, cw = 0, chh = 0, dpr = 1, res = [], size = read().base, shown = null, job = 0;
  let tileSmall = null, tileBig = null;

  function tiles(cell) {
    // one knit stitch is a V of two loops; a tile is drawn once, then repeated by the canvas
    const mk = (w, h, line) => {
      const t = document.createElement('canvas'); t.width = Math.max(2, Math.round(w * dpr)); t.height = Math.max(2, Math.round(h * dpr));
      const g = t.getContext('2d'); g.scale(t.width / w, t.height / h);
      g.fillStyle = '#16120d'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d9b25a'; g.lineWidth = line; g.lineCap = 'round';
      g.beginPath(); g.moveTo(w * .12, h * .05); g.quadraticCurveTo(w * .22, h * .75, w * .5, h * .98); g.moveTo(w * .88, h * .05); g.quadraticCurveTo(w * .78, h * .75, w * .5, h * .98); g.stroke();
      g.strokeStyle = 'rgba(255,236,180,.35)'; g.lineWidth = line * .45; g.beginPath(); g.moveTo(w * .2, h * .12); g.lineTo(w * .32, h * .6); g.stroke();
      return ctx.createPattern(t, 'repeat');
    };
    tileSmall = mk(cell.w, cell.h, Math.max(.6, cell.w * .28));
    tileBig = mk(14, 10, 3.2);
  }
  let geo = null;
  function layout() {
    const r = cv.getBoundingClientRect(); if (!r.width) return false;
    dpr = Math.min(devicePixelRatio || 1, lean ? 1.25 : 2);
    cw = Math.round(r.width);
    res = grade(read());
    const maxSts = Math.max(...res.map(x => x.sts));
    const gauge = read().gauge, rowGauge = gauge * 1.4;
    const cellW = (cw - 28) / maxSts, cellH = cellW * gauge / rowGauge;
    const rows = Math.round(CM_TALL * rowGauge / 10);
    chh = Math.round(rows * cellH + 46);
    cv.style.height = chh + 'px';
    cv.width = Math.round(cw * dpr); cv.height = Math.round(chh * dpr);
    ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    geo = { cellW, cellH, rows, gauge, pxPerCm: cellW * gauge / 10 };
    tiles({ w: cellW, h: cellH });
    return true;
  }
  const sts = s => res.find(x => x.size === s);
  // draw `rows` complete rows of size s, plus a part row, and the needle
  function paint(s, rowsDone, part, ghost) {
    const x = sts(s); if (!x || !geo) return;
    const { cellW, cellH, rows, pxPerCm } = geo; const w = x.sts * cellW;
    const x0 = Math.round((cw - w) / 2), base = chh - 30;
    ctx.clearRect(0, 0, cw, chh);
    if (ghost && ghost !== s && sts(ghost)) {
      const gw = sts(ghost).sts * cellW;
      ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(217,178,90,.45)'; ctx.lineWidth = 1;
      ctx.strokeRect((cw - gw) / 2 + .5, base - rows * cellH + .5, gw, rows * cellH); ctx.setLineDash([]);
    }
    ctx.fillStyle = tileSmall;
    ctx.save(); ctx.translate(x0, 0);
    const full = Math.floor(rowsDone);
    if (full > 0) ctx.fillRect(0, base - full * cellH, w, full * cellH);
    // knitting alternates direction each row, like flat knitting does
    let nx = 0, ny = base - full * cellH;
    if (full < rows && part > 0) {
      const pw = Math.round(x.sts * part) * cellW, ltr = full % 2 === 0;
      ctx.fillRect(ltr ? 0 : w - pw, ny - cellH, pw, cellH);
      nx = ltr ? pw : w - pw; ny -= cellH;
    }
    ctx.restore();
    // ruler, 10 cm ticks, on the same scale
    ctx.strokeStyle = 'rgba(244,236,216,.5)'; ctx.fillStyle = 'rgba(244,236,216,.75)'; ctx.font = '10px ui-monospace,monospace'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, base + 8.5); ctx.lineTo(x0 + w, base + 8.5);
    for (let c = 0; c * 10 * pxPerCm <= w + .5; c++) { const tx = Math.round(x0 + c * 10 * pxPerCm) + .5; ctx.moveTo(tx, base + 4); ctx.lineTo(tx, base + 13); }
    ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillText(`${x.actual.toFixed(1)} cm · ${x.sts} sts`, cw / 2, base + 26);
    // the loupe: the last few stitches at true knit scale, following the needle
    if (part > 0 || rowsDone < rows) {
      const lx = Math.min(cw - 44, Math.max(44, x0 + nx)), ly = Math.max(40, ny - 40);
      ctx.save(); ctx.beginPath(); ctx.arc(lx, ly, 34, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#0b0906'; ctx.fillRect(lx - 34, ly - 34, 68, 68);
      // in the loupe the needle sits at the centre: finished rows below it, the current row up to it
      const off = (nx / cellW * 14) % 14, ltr = full % 2 === 0;
      ctx.translate(lx - 34 - off, ly - 34); ctx.fillStyle = tileBig;
      ctx.fillRect(0, 39, 96, 40);
      if (ltr) ctx.fillRect(0, 29, 34 + off, 10); else ctx.fillRect(34 + off, 29, 62, 10);
      ctx.restore();
      ctx.strokeStyle = '#d9b25a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(lx, ly, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(217,178,90,.5)'; ctx.beginPath(); ctx.moveTo(lx, ly + 34); ctx.lineTo(x0 + nx, ny + cellH / 2); ctx.stroke();
    }
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(244,236,216,.55)';
    ctx.fillText(`${s} · ${Math.min(rows, Math.ceil(rowsDone))}/${rows} rows`, 8, 14);
  }
  function say(s) {
    const x = sts(s), r = read(); if (!x) return;
    label.textContent = `${s}: ${x.sts} stitches across the ${r.factor === .5 ? 'front panel' : 'full round'} at ${r.gauge} sts per 10 cm, ${x.actual.toFixed(1)} cm wide (target ${x.finished.toFixed(1)} cm, rounded to a ${r.repeat}-stitch repeat).`;
  }
  function knit(s) {
    const my = ++job, from = shown, rows = geo.rows;
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.textContent === s)));
    say(s);
    if (!anim) { paint(s, rows, 0, null); shown = s; return; }
    const unravel = from ? 380 : 0, knitT = lean ? 1300 : 1700, t0 = performance.now();
    // 30 frames a second is plenty for knitting, on every tier below a desktop GPU
    const fps = state.tier <= 2 ? 1000 / 30 : 0; let lastDraw = 0;
    const frame = now => {
      if (my !== job) return;
      if (fps && now - lastDraw < fps) { requestAnimationFrame(frame); return; } lastDraw = now;
      const t = now - t0;
      if (t < unravel) { const k = 1 - t / unravel; paint(from, rows * k * k, 0, null); }
      else {
        const k = Math.min(1, (t - unravel) / knitT), done = rows * (1 - Math.pow(1 - k, 1.6));
        paint(s, done, done % 1, from);
        if (k >= 1) { paint(s, rows, 0, from); shown = s; return; }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  btns.forEach(b => b.addEventListener('click', () => { size = b.textContent; knit(size); }));
  // follow the grader: any change there re-grades and re-knits here
  if (ex) {
    let t = 0;
    const again = () => { clearTimeout(t); t = setTimeout(() => { if (layout()) { if (!SIZES.includes(size)) size = 'M'; shown = null; knit(size); } }, 260); };
    $$('#ss-gauge, #ss-fin, #ss-rep', ex).forEach(n => n.addEventListener('input', again));
    $('#ss-base', ex)?.addEventListener('input', () => { size = read().base; again(); });
    $$('[data-factor], [data-craft]', ex).forEach(n => n.addEventListener('click', again));
  }
  let lastW = 0, rt = 0;
  new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { const w = cv.clientWidth; if (w && w !== lastW) { lastW = w; if (layout()) { job++; paint(shown || size, geo.rows, 0, null); } } }, 150); }).observe(cv);
  if (!layout()) return;
  lastW = cv.clientWidth;
  // knit for the first time when the panel is actually on screen
  paint(size, 0, 0, null); say(size);
  btns.forEach(b => b.setAttribute('aria-pressed', String(b.textContent === size)));
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); knit(size); } }, { threshold: .4 });
  io.observe(cv);
}
