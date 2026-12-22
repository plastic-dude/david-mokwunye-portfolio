// Draw a human. The alien studies it with a few honest heuristics and files it locally.
import { el, store, toast } from '../core.js';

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

// The pad must never move under the pen: no page scroll, no text selection, no callout, no
// re-allocation while drawing. The bitmap is sized once (and again only when the pad's width
// really changes), each move draws only its new segment, and every coalesced sample is kept.
export default function draw(node) {
  const cv = el('canvas', { class: 'draw-pad', role: 'img', 'aria-label': 'Drawing pad. Draw a human with your finger, pen or mouse.' });
  const ro = el('div', { class: 'readout', 'aria-live': 'polite' });
  const gallery = el('div', { class: 'draw-gallery', 'aria-label': 'Specimen gallery' });
  const ui = el('div', { class: 'toy-ui' },
    el('button', { class: 'tbtn hot', type: 'button', text: 'Analyse specimen', onclick: run }),
    el('button', { class: 'tbtn', type: 'button', text: 'Clear', onclick: () => { strokes = []; paint(); ro.textContent = 'Clean slate.'; } }),
    el('span', { text: 'Keyboard users: press “Analyse” for a polite verdict anyway.' }));
  node.append(cv, ui, ro, gallery);
  let strokes = [], cur = null, pid = null, ctx = null, W = 0, H = 0, box = null;

  function size() {
    const r = cv.getBoundingClientRect(); const w = Math.round(r.width), h = Math.round(r.height);
    if (!w || (w === W && h === H && ctx)) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = w; H = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }
  const ink = () => { ctx.strokeStyle = '#2b2116'; ctx.lineWidth = 3; ctx.lineCap = ctx.lineJoin = 'round'; };
  function paint() {
    if (!ctx) size(); if (!ctx) return;
    ctx.fillStyle = '#f4ecd8'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(43,33,22,.35)'; ctx.font = '11px ui-monospace,monospace'; ctx.fillText('SPECIMEN SKETCH · FIELD NOTES, URANUS', 12, 18);
    ink();
    for (const s of strokes) { ctx.beginPath(); s.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); if (s.length === 1) ctx.lineTo(s[0][0] + .01, s[0][1]); ctx.stroke(); }
  }
  // the pad's box is read once per stroke (it cannot move while the page is locked under the pen)
  const at = e => [Math.max(0, Math.min(W, e.clientX - box.left)), Math.max(0, Math.min(H, e.clientY - box.top))];
  const stop = e => { if (e.cancelable) e.preventDefault(); };
  cv.addEventListener('pointerdown', e => {
    if (e.button > 0 || cur) return;
    stop(e); size(); box = cv.getBoundingClientRect();
    pid = e.pointerId; try { cv.setPointerCapture(pid); } catch { /* already released */ }
    cur = [at(e)]; strokes.push(cur);
    ink(); ctx.beginPath(); ctx.moveTo(cur[0][0], cur[0][1]); ctx.lineTo(cur[0][0] + .01, cur[0][1]); ctx.stroke();
  });
  cv.addEventListener('pointermove', e => {
    if (!cur || e.pointerId !== pid) return;
    stop(e);
    const evs = e.getCoalescedEvents?.() || []; const list = evs.length ? evs : [e];
    ink(); ctx.beginPath(); let [lx, ly] = cur[cur.length - 1]; ctx.moveTo(lx, ly);
    for (const ev of list) { const p = at(ev); if (Math.abs(p[0] - lx) + Math.abs(p[1] - ly) < .5) continue; cur.push(p); ctx.lineTo(p[0], p[1]); lx = p[0]; ly = p[1]; }
    ctx.stroke();
  });
  const end = e => { if (e.pointerId !== pid) return; cur = null; pid = null; try { cv.releasePointerCapture(e.pointerId); } catch { /* gone */ } };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('lostpointercapture', end);
  // belt and braces for browsers that still start a scroll or a long-press menu from touch
  for (const t of ['touchstart', 'touchmove']) cv.addEventListener(t, stop, { passive: false });
  cv.addEventListener('contextmenu', stop); cv.addEventListener('selectstart', stop); cv.addEventListener('dragstart', stop);

  function run() {
    const res = analyse(strokes, W, H);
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
    gallery.replaceChildren(...store.get('gallery', []).map(g => el('figure', {}, el('img', { src: g.src, alt: `Earlier sketch, filed as ${g.kind}`, width: 90, height: 60 }), g.kind)));
  }
  // only a real change of the pad's size re-allocates (a phone toolbar sliding in changes height, not the pad)
  let rt = 0;
  new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (!cur && size()) paint(); }, 120); }).observe(cv);
  size(); paint(); showGallery();
  ro.textContent = 'Draw a human. Any human. I will tell you what I see.';
}
