// Draw a human. The alien studies it with a few honest heuristics and files it locally.
import { el, store, toast, sha256, emit } from '../core.js';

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
      // the drawing, as bright strokes on nothing: the sky's swarm can take its shape (wonder.js)
      try {
        const xs = strokes.flat(), x0 = Math.min(...xs.map(p => p[0])), x1 = Math.max(...xs.map(p => p[0])), y0 = Math.min(...xs.map(p => p[1])), y1 = Math.max(...xs.map(p => p[1]));
        const k = 240 / Math.max(1, x1 - x0, y1 - y0), m = document.createElement('canvas'); m.width = Math.ceil((x1 - x0) * k) + 24; m.height = Math.ceil((y1 - y0) * k) + 24;
        const c = m.getContext('2d'); c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineCap = c.lineJoin = 'round';
        for (const s of strokes) { c.beginPath(); s.forEach((p, i) => (i ? c.lineTo : c.moveTo).call(c, (p[0] - x0) * k + 12, (p[1] - y0) * k + 12)); if (s.length === 1) c.lineTo((s[0][0] - x0) * k + 12.5, (s[0][1] - y0) * k + 12); c.stroke(); }
        emit('drawn', { src: m.toDataURL('image/png'), kind: res.kind });
      } catch { /* nothing to share */ }
      const btn = el('button', { class: 'tbtn hot', type: 'button', text: 'Issue my specimen certificate' });
      btn.addEventListener('click', () => certificate(res, btn));
      ro.append(btn);
    }
  }
  // a keepsake: the sketch, its verdict and a SHA-256 of its strokes, on a 1080×1350 card, saved as a PNG
  async function certificate(res, btn) {
    btn.disabled = true; btn.textContent = 'Printing…';
    const n = String(store.get('specimen', 0)).padStart(4, '0');
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d');
    try { await Promise.all(['700 40px Unbounded', '400 20px "JetBrains Mono"', 'italic 400 40px "Instrument Serif"'].map(f => document.fonts?.load(f))); } catch { /* system faces then */ }
    const mono = '"JetBrains Mono",ui-monospace,monospace';
    g.fillStyle = '#05060b'; g.fillRect(0, 0, 1080, 1350);
    for (let i = 0; i < 260; i++) { const x = (i * 7919) % 1080, y = (i * 104729) % 1350; g.fillStyle = `rgba(232,240,238,${(i % 7) / 14})`; g.fillRect(x, y, i % 3 ? 1.5 : 2.5, i % 3 ? 1.5 : 2.5); }
    g.strokeStyle = 'rgba(143,224,214,.45)'; g.lineWidth = 2; g.strokeRect(40, 40, 1000, 1270); g.strokeRect(52, 52, 976, 1246);
    g.fillStyle = '#c6ff3d'; g.font = `500 22px ${mono}`; g.fillText('FIELD NOTES FROM URANUS · SPECIMEN RECORD', 96, 128);
    g.fillStyle = '#e8f0ee'; g.font = '700 64px Unbounded, system-ui, sans-serif'; g.fillText(`Specimen #${n}`, 96, 220);
    g.fillStyle = '#8d9aa5'; g.font = 'italic 400 38px "Instrument Serif", Georgia, serif'; g.fillText('was asked what humans look like, and answered.', 96, 280);
    // the sketch on its paper
    g.save(); g.translate(96, 330); g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, 888, 592); g.drawImage(cv, 0, 0, 888, 592); g.restore();
    g.fillStyle = '#e8f0ee'; g.font = '700 40px Unbounded, system-ui, sans-serif';
    const verdict = (res.lines[res.lines.length - 1] || '').replace(/^Recording as: /, '').replace(/\.$/, '');
    g.fillText(`Recorded as: ${verdict}`, 96, 1010);
    g.fillStyle = '#8d9aa5'; g.font = `400 22px ${mono}`;
    g.fillText((res.lines[1] || '').slice(0, 70), 96, 1056);
    const hash = await sha256(JSON.stringify(strokes.map(st => st.map(p => [Math.round(p[0]), Math.round(p[1])]))));
    g.fillText(`sketch sha-256 ${hash ? hash.slice(0, 32) : 'unavailable'}`, 96, 1100);
    const when = new Date();
    g.fillText(`filed ${when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · ${when.toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' })} in Uturu`, 96, 1136);
    // the seal: Uranus on its side
    g.save(); g.translate(940, 1200); g.rotate(-1.71); g.scale(.8, .8);
    g.strokeStyle = 'rgba(198,255,61,.85)'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 118, 26, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#8fe0d6'; g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(5,6,11,.25)'; g.fillRect(-62, -12, 124, 10); g.fillRect(-62, 14, 124, 6);
    g.restore();
    g.fillStyle = '#56616c'; g.font = `400 18px ${mono}`; g.fillText('MOKDAVONY · github.com/plastic-dude · kept on your device only', 96, 1262);
    c.toBlob(b => {
      btn.disabled = false; btn.textContent = 'Issue it again';
      if (!b) { toast('This browser would not print the certificate.'); return; }
      const url = URL.createObjectURL(b);
      const a = el('a', { class: 'tbtn', href: url, download: `specimen-${n}.png`, text: 'Save certificate (PNG)' });
      const img = el('img', { class: 'cert-prev', src: url, alt: `Certificate for specimen ${n}, recorded as ${verdict}`, width: 216, height: 270 });
      ro.querySelector('.cert')?.remove();
      ro.append(el('div', { class: 'cert' }, img, a));
      toast('Certificate printed. It never leaves your device unless you save it.');
    }, 'image/png');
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
