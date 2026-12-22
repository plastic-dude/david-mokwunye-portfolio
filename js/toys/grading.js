// Stitch & Scale / EMLUX, miniature: the real additive grading formula, a size table, and a swatch that re-knits.
import { el, loop, fitCanvas, state } from '../core.js';
import { grade, SIZES, CYC_BUST_CM } from './grading-engine.js';

export default function grading(node) {
  node.append(el('p', { class: 'toy-title', text: 'EMLUX grading engine' }));
  const num = (id, v, min, max, step, label) => el('label', {}, label, el('input', { type: 'number', id, value: v, min, max, step, inputmode: 'decimal', style: 'width:76px' }));
  const sizeSel = el('select', { id: 'g-base' }); SIZES.forEach(s => sizeSel.append(el('option', { value: s, text: s }))); sizeSel.value = 'M';
  const typeSel = el('select', { id: 'g-type' });
  [['panel', 'Front panel width (× 0.5)'], ['circ', 'Body circumference (× 1.0)']].forEach(([v, t]) => typeSel.append(el('option', { value: v, text: t })));
  const ui = el('div', { class: 'toy-ui', style: 'margin-top:30px' },
    num('g-gauge', 22, 8, 40, 0.5, 'Gauge sts/10cm'), el('label', {}, 'Base', sizeSel), el('label', {}, 'Measure', typeSel),
    num('g-ease', 10, -10, 40, 1, 'Ease cm'), num('g-rep', 2, 1, 24, 1, 'Repeat'));
  const table = el('div', { style: 'overflow:auto;border-top:1px solid rgba(159,227,220,.16)' });
  const cv = el('canvas', { style: 'height:150px', role: 'img', 'aria-label': 'Knitted swatch for the selected size' });
  const ro = el('div', { class: 'readout', 'aria-live': 'polite' });
  node.append(ui, table, cv, ro);
  const $ = s => node.querySelector(s);

  let rows = [], pick = 'M', knit = 0, targetRows = 0;
  function compute() {
    const gauge = Math.max(4, +$('#g-gauge').value || 22), base = sizeSel.value, ease = +$('#g-ease').value || 0, rep = Math.max(1, Math.round(+$('#g-rep').value || 1));
    const panel = typeSel.value === 'panel';
    const baseFinished = panel ? (CYC_BUST_CM[base] + ease) / 2 : CYC_BUST_CM[base] + ease;
    rows = grade({ gauge, base, baseFinished, factor: panel ? 0.5 : 1, repeat: rep });
    const t = el('table', { style: 'width:100%;border-collapse:collapse;font:12px ui-monospace,monospace' });
    t.append(el('thead', {}, el('tr', {}, ...['Size', 'Body', 'Finished', 'Stitches', 'Actual'].map(h => el('th', { style: 'text-align:right;padding:6px 10px;color:#6b7884;font-weight:500', text: h })))));
    const tb = el('tbody');
    rows.forEach(r => {
      const tr = el('tr', { tabindex: 0, role: 'button', 'aria-label': `Knit size ${r.size}`, style: `cursor:pointer;${r.size === pick ? 'background:rgba(229,170,66,.16)' : ''}`, onclick: () => select(r.size), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(r.size); } } },
        ...[r.size + (r.size === base ? ' •' : ''), r.body.toFixed(1), r.finished.toFixed(1) + ' cm', String(r.sts), r.actual.toFixed(1) + ' cm'].map((v, i) => el('td', { style: `text-align:right;padding:6px 10px;border-top:1px solid rgba(159,227,220,.08);${i === 3 ? 'color:#e5aa42;font-weight:700' : ''}`, text: v })));
      tb.append(tr);
    });
    t.append(tb); table.replaceChildren(t);
    ro.innerHTML = `finished(target) = finished(base) + (body(target) − body(base)) × <b>${panel ? '0.5' : '1.0'}</b> · counts rounded to a repeat of <b>${rep}</b> · body = Craft Yarn Council women's bust ranges, midpoints. Tap a size to knit it.`;
    knit = 0; L.kick();
  }
  function select(s) { pick = s; compute(); }
  ['#g-gauge', '#g-ease', '#g-rep'].forEach(s => $(s).addEventListener('input', compute));
  sizeSel.addEventListener('change', compute); typeSel.addEventListener('change', compute);

  const L = loop(cv, dt => { knit = state.reducedMotion ? 1e9 : knit + dt * 30; draw(); });
  function draw() {
    const { ctx, w, h } = fitCanvas(cv, 1.5);
    ctx.fillStyle = '#0a0c12'; ctx.fillRect(0, 0, w, h);
    const r = rows.find(x => x.size === pick) || rows[0]; if (!r) return;
    const maxSts = Math.max(...rows.map(x => x.sts));
    const sw = Math.max(3, Math.min(10, (w - 40) / maxSts)), shh = sw * 1.25;
    const totalRows = Math.floor((h - 34) / shh); targetRows = totalRows;
    const done = Math.min(totalRows, Math.floor(knit));
    const x0 = (w - r.sts * sw) / 2;
    for (let row = 0; row < done; row++) {
      const y = h - 14 - (row + 1) * shh;
      for (let s = 0; s < r.sts; s++) {
        const x = x0 + s * sw, shade = 0.8 + ((s * 7 + row * 3) % 5) * 0.04;
        ctx.strokeStyle = `rgba(${Math.round(200 * shade)},${Math.round(146 * shade)},${Math.round(42 * shade)},1)`; ctx.lineWidth = Math.max(1, sw * .32);
        ctx.beginPath(); ctx.moveTo(x + sw * .1, y); ctx.lineTo(x + sw * .5, y + shh * .9); ctx.lineTo(x + sw * .9, y); ctx.stroke();
      }
    }
    ctx.fillStyle = '#EDE8DF'; ctx.font = '11px ui-monospace,monospace'; ctx.textAlign = 'left';
    ctx.fillText(`${r.size}: ${r.sts} stitches cast on · ${r.actual.toFixed(1)} cm`, 10, 16);
    if (done >= totalRows && !state.reducedMotion) return; // finished: stop asking for frames
  }
  compute();
}
