// Draw a human. The alien studies it with a few honest heuristics and files it locally.
import { el, fitCanvas, store, toast } from '../core.js';

export function analyse(strokes, w, h) {
  const pts = strokes.flat();
  if (pts.length < 4) return { lines: ['Specimen submitted nothing.', 'Very human. Recording as: shy.'], kind: 'shy' };
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
  let loops = 0, limbs = 0, scribble = 0;
  for (const s of strokes) {
    if (s.length < 3) continue;
    let len = 0; for (let i = 1; i < s.length; i++) len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    const chord = Math.hypot(s[s.length - 1][0] - s[0][0], s[s.length - 1][1] - s[0][1]);
    if (len > 30 && chord < len * 0.22) loops++;
    else if (chord > len * 0.8 && len > 20) limbs++;
    else scribble++;
  }
  const aspect = bh / Math.max(1, bw);
  const lines = [`Strokes: ${strokes.length}. Closed shapes (heads, eyes?): ${loops}. Straight limbs: ${limbs}.`];
  let kind;
  if (limbs > 8) { lines.push('Too many limbs. Are you certain this is not an insect?'); kind = 'insect'; }
  else if (loops >= 1 && limbs === 0) { lines.push('A round body with no limbs. I have seen this before.'); kind = 'bean'; }
  else if (loops >= 1 && limbs >= 3 && aspect > 1.2) { lines.push('Upright. One head. Several limbs. This matches the rumours.'); kind = 'human'; }
  else if (aspect < 0.7) { lines.push('Horizontal specimen. Resting, or a very long dog.'); kind = 'horizontal'; }
  else if (scribble > loops + limbs) { lines.push('Mostly scribble. Humans are more chaotic than I was told.'); kind = 'chaos'; }
  else { lines.push('Inconclusive. Possibly a human seen from far away.'); kind = 'unknown'; }
  lines.push(`Recording as: ${kind === 'human' ? 'human (probably)' : kind === 'bean' ? 'bean' : kind === 'insect' ? 'not a human' : 'bean'}.`);
  return { lines, kind };
}

export default function draw(node) {
  const cv = el('canvas', { style: 'height:340px;cursor:crosshair', role: 'img', 'aria-label': 'Drawing pad. Draw a human with your finger, pen or mouse.' });
  const ro = el('div', { class: 'readout', 'aria-live': 'polite' });
  const gallery = el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;padding:8px 12px;border-top:1px solid rgba(159,227,220,.16)', 'aria-label': 'Specimen gallery' });
  const ui = el('div', { class: 'toy-ui' },
    el('button', { class: 'tbtn hot', type: 'button', text: 'Analyse specimen', onclick: run }),
    el('button', { class: 'tbtn', type: 'button', text: 'Clear', onclick: () => { strokes = []; paint(); ro.textContent = 'Clean slate.'; } }),
    el('span', { text: 'Keyboard users: press “Analyse” for a polite verdict anyway.' }));
  node.append(cv, ui, ro, gallery);
  let strokes = [], cur = null;
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => { cur = [at(e)]; strokes.push(cur); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!cur) return; cur.push(at(e)); paint(); });
  cv.addEventListener('pointerup', () => { cur = null; });
  function paint() {
    const { ctx, w, h } = fitCanvas(cv, 2);
    ctx.fillStyle = '#f4ecd8'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(43,33,22,.35)'; ctx.font = '11px ui-monospace,monospace'; ctx.fillText('SPECIMEN SKETCH · FIELD NOTES, URANUS', 12, 18);
    ctx.strokeStyle = '#2b2116'; ctx.lineWidth = 3; ctx.lineCap = ctx.lineJoin = 'round';
    for (const s of strokes) { ctx.beginPath(); s.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.stroke(); }
  }
  function run() {
    const r = cv.getBoundingClientRect(), res = analyse(strokes, r.width, r.height);
    ro.innerHTML = res.lines.map(l => `<div>${l.replace(/[<>&]/g, '')}</div>`).join('');
    if (strokes.length) {
      try {
        const t = document.createElement('canvas'); t.width = 120; t.height = 80; const c = t.getContext('2d'); c.drawImage(cv, 0, 0, 120, 80);
        const g = store.get('gallery', []); g.unshift({ src: t.toDataURL('image/jpeg', .6), kind: res.kind }); store.set('gallery', g.slice(0, 6)); showGallery();
      } catch { /* storage full */ }
      toast('Specimen filed. Thank you for your contribution to alien science.');
    }
  }
  function showGallery() {
    gallery.replaceChildren(...store.get('gallery', []).map(g => el('figure', { style: 'margin:0;text-align:center;font:10px ui-monospace,monospace;color:#9aa8b3' }, el('img', { src: g.src, alt: `Earlier sketch, filed as ${g.kind}`, width: 90, height: 60, style: 'border-radius:4px;display:block' }), g.kind)));
  }
  addEventListener('resize', paint, { passive: true });
  paint(); showGallery();
  ro.textContent = 'Draw a human. Any human. I will tell you what I see.';
}
