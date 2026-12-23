// Terrafide: walk a boundary, screen it, issue a Farm Passport with a real SHA-256 (WebCrypto).
// The map is synthetic (labelled as such, like the product's own demo); the screen here is a plain
// polygon-overlap test against the drawn 2020 forest patch, not Earth Engine.
import { $, $$, state, sha256 } from '../core.js';

const NS = 'http://www.w3.org/2000/svg';
const FOREST = [[215, 140], [295, 120], [298, 218], [205, 218]];
const SAMPLE = [[70, 70], [128, 52], [168, 86], [150, 140], [96, 150], [58, 118]];
const M_PER_UNIT = 1.1; // map scale: 1 svg unit ≈ 1.1 m → sample plot ≈ 1 ha

function area(pts) { let a = 0; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a / 2); }
function inside([x, y], poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function overlapShare(poly) {
  // sample a grid over the plot's bounding box, count points also inside the forest patch
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  let n = 0, f = 0;
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 2) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 2) { if (inside([x, y], poly)) { n++; if (inside([x, y], FOREST)) f++; } }
  return n ? f / n : 0;
}

export default function terrafide(ex, { gsap }) {
  const svg = $('#tf-svg', ex), poly = $('#tf-poly', ex), ptsG = $('#tf-pts', ex), walker = $('#tf-walker', ex);
  const out = { id: $('#tfp-id', ex), area: $('#tfp-area', ex), v: $('#tfp-v', ex), forest: $('#tfp-forest', ex), res: $('#tfp-res', ex), hash: $('#tfp-hash', ex), stamp: $('#tfp-stamp', ex) };
  let pts = [], busy = false, plotNo = 7;
  const draw = () => {
    poly.setAttribute('points', pts.map(p => p.join(',')).join(' '));
    ptsG.replaceChildren(...pts.map(([x, y]) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 3.2); return c; }));
  };
  const reset = () => { pts = []; draw(); vreset(); walker.setAttribute('d', ''); out.id.textContent = 'TF-IDN-—'; ['area', 'v', 'forest', 'res', 'hash'].forEach(k => out[k].textContent = '—'); out.stamp.className = 'tfp-stamp'; out.stamp.innerHTML = 'NOT YET<br><small>WALKED</small>'; };
  async function issue() {
    if (pts.length < 4) { out.res.textContent = `${pts.length}/4 corners`; return; }
    const ha = area(pts) * M_PER_UNIT * M_PER_UNIT / 10000, share = overlapShare(pts);
    const ok = share < .005;
    const id = `TF-IDN-${String(plotNo).padStart(4, '0')}`;
    out.id.textContent = id; out.v.textContent = pts.length; out.area.textContent = `${ha.toFixed(2)} ha`;
    out.forest.textContent = `${(share * 100).toFixed(1)} %`;
    out.res.textContent = ok ? 'Passed' : 'Re-walk';
    out.stamp.className = 'tfp-stamp ' + (ok ? 'ok' : 'bad'); out.stamp.innerHTML = ok ? 'PASSED<br><small>SCREEN</small>' : 'RE-WALK<br><small>FOREST 2020</small>';
    const record = JSON.stringify({ schema: 'terrafide.passport/0.1-demo', id, polygon: pts, area_ha: +ha.toFixed(2), forest_2020_share: +share.toFixed(4), synthetic: true });
    const h = await sha256(record);
    const text = h || 'WebCrypto needs https';
    issued = h ? { record: JSON.parse(record), hash: h } : null; tampered = false; glyph(h, null, true); vready();
    if (gsap && state.tier > 0) {
      const o = { p: 0 }; gsap.to(o, { p: 1, duration: 1, ease: 'power2.out', onUpdate: () => { const k = Math.floor(o.p * text.length); out.hash.textContent = text.slice(0, k) + Array.from({ length: Math.min(12, text.length - k) }, () => '0123456789abcdef'[Math.random() * 16 | 0]).join(''); }, onComplete: () => { out.hash.textContent = text; } });
      gsap.fromTo(out.stamp, { scale: 2.2, opacity: 0, rotate: -20 }, { scale: 1, opacity: 1, rotate: -4, duration: .5, ease: 'back.out(2.5)' });
    } else out.hash.textContent = text;
  }
  // ---- /verify: the passport's record is re-hashed and compared with its seal ----
  const gSvg = $('#tfp-glyph', ex), vres = $('#tfp-vres', ex), check = $('#tfp-check', ex), tamper = $('#tfp-tamper', ex);
  let issued = null, tampered = false, gInk = null, gDiff = null, clipR = null;
  if (gSvg) {
    const clip = document.createElementNS(NS, 'clipPath'); clip.id = 'tfp-clip'; clipR = document.createElementNS(NS, 'rect'); clipR.setAttribute('width', 20); clipR.setAttribute('height', 20); clip.append(clipR);
    const defs = document.createElementNS(NS, 'defs'); defs.append(clip);
    gInk = document.createElementNS(NS, 'path'); gInk.setAttribute('fill', 'currentColor'); gInk.setAttribute('clip-path', 'url(#tfp-clip)');
    gDiff = document.createElementNS(NS, 'path'); gDiff.setAttribute('class', 'tfp-diff');
    gSvg.append(defs, gInk, gDiff);
  }
  const bits = h => Array.from(h, c => parseInt(c, 16).toString(2).padStart(4, '0')).join('');
  const cells = b => { let d = ''; for (let i = 0; i < 256; i++) if (b[i] === '1') d += `M${2 + i % 16} ${2 + (i / 16 | 0)}h1v1h-1z`; return d; };
  function glyph(h, prev, reveal) {
    if (!gInk) return;
    if (!h) { gInk.setAttribute('d', ''); gDiff.setAttribute('d', ''); return; }
    const b = bits(h); gInk.setAttribute('d', cells(b));
    let diff = '', flipped = 0;
    if (prev) { const p = bits(prev); for (let i = 0; i < 256; i++) if (p[i] !== b[i]) { flipped++; diff += `M${2 + i % 16} ${2 + (i / 16 | 0)}h1v1h-1z`; } }
    gDiff.setAttribute('d', diff);
    if (reveal && gsap && state.tier > 0 && !state.reducedMotion) gsap.fromTo(clipR, { attr: { height: 0 } }, { attr: { height: 20 }, duration: .9, ease: 'steps(16)' });
    else clipR.setAttribute('height', 20);
    return flipped;
  }
  function vreset() { issued = null; tampered = false; glyph(null); if (check) { check.disabled = tamper.disabled = true; tamper.textContent = 'Move one corner 1 m'; vres.className = 'tfp-vres'; vres.textContent = 'Each bit of the hash is one cell of the glyph. Issue a passport, then verify it.'; } }
  function vready() { if (!check) return; check.disabled = tamper.disabled = !issued; tamper.textContent = 'Move one corner 1 m'; vres.className = 'tfp-vres'; vres.textContent = issued ? 'Passport sealed. Anyone holding the record can re-hash it and compare.' : 'WebCrypto is unavailable on this page, so nothing can be sealed.'; }
  const current = () => { if (!issued) return null; const r = JSON.parse(JSON.stringify(issued.record)); if (tampered) r.polygon[0][0] += 1; return r; };
  check?.addEventListener('click', async () => {
    const r = current(); if (!r) return;
    const h = await sha256(JSON.stringify(r));
    const ok = h === issued.hash;
    vres.className = 'tfp-vres ' + (ok ? 'ok' : 'bad');
    if (ok) { glyph(h, null, false); vres.textContent = `VERIFIED · the record re-hashes to the sealed value ${h.slice(0, 8)}…`; }
    else { const n = glyph(h, issued.hash, false); vres.textContent = `MISMATCH · one corner moved about a metre and ${n} of 256 bits flipped (red). The seal no longer matches the record.`; }
    if (gsap && state.tier > 0 && !state.reducedMotion) gsap.fromTo(gSvg, { scale: ok ? 1.08 : 1 }, ok ? { scale: 1, duration: .5, ease: 'back.out(3)' } : { keyframes: [{ x: -4 }, { x: 4 }, { x: -2 }, { x: 0 }], duration: .3 });
  });
  tamper?.addEventListener('click', () => {
    if (!issued) return; tampered = !tampered;
    tamper.textContent = tampered ? 'Put the corner back' : 'Move one corner 1 m';
    vres.className = 'tfp-vres'; vres.textContent = tampered ? 'Corner 1 now sits about a metre east in the record. Verify it.' : 'Record restored. Verify it.';
    if (!tampered) glyph(issued.hash, null, false);
  });
  const toSvg = e => { const r = svg.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 300), Math.round((e.clientY - r.top) / r.height * 220)]; };
  svg.addEventListener('click', e => { if (busy) return; if (out.res.textContent === 'Passed' || out.res.textContent === 'Re-walk') { reset(); plotNo++; } pts.push(toSvg(e)); draw(); if (pts.length >= 4) issue(); else out.res.textContent = `${pts.length}/4 corners`; });
  $('#tf-clear', ex).addEventListener('click', reset);
  async function walkSample() {
    if (busy) return; busy = true; reset();
    if (!gsap || state.tier === 0) { pts = SAMPLE.map(p => [...p]); draw(); await issue(); busy = false; return; }
    // the field agent walks the boundary: a dotted trail, a corner dropped at each turn
    const path = [...SAMPLE, SAMPLE[0]], o = { i: 0 };
    await new Promise(res => gsap.to(o, { i: path.length - 1, duration: 3.2, ease: 'none', onUpdate() {
      const k = Math.floor(o.i), t = o.i - k, a = path[k], b = path[Math.min(k + 1, path.length - 1)];
      const cur = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      walker.setAttribute('d', 'M' + path.slice(0, k + 1).map(p => p.join(' ')).join(' L') + ` L${cur[0]} ${cur[1]}`);
      if (pts.length < Math.min(k + 1, SAMPLE.length)) { pts.push([...SAMPLE[pts.length]]); draw(); const c = ptsG.lastChild; gsap.from(c, { attr: { r: 9 }, opacity: 0, duration: .4, ease: 'back.out(3)' }); }
    }, onComplete: res }));
    // satellite screen: a sweep crosses the map
    const sweep = document.createElementNS(NS, 'rect'); sweep.setAttribute('x', -10); sweep.setAttribute('width', 8); sweep.setAttribute('height', 220); sweep.setAttribute('fill', 'rgba(125,42,30,.35)'); svg.append(sweep);
    await new Promise(res => gsap.fromTo(sweep, { attr: { x: -10 } }, { attr: { x: 300 }, duration: .9, ease: 'power2.inOut', onComplete: () => { sweep.remove(); res(); } }));
    await issue(); busy = false;
  }
  $('#tf-walk', ex).addEventListener('click', walkSample);
  if (gsap && state.tier > 0) {
    gsap.from($('#tf-passport', ex), { y: 50, opacity: 0, duration: 1.1, scrollTrigger: { trigger: '#tf-passport', start: 'top 88%', once: true } });
    gsap.from($$('.tf-h, .tf-em, .tf-p, .tf-actions', ex), { y: 26, opacity: 0, stagger: .1, duration: 1, scrollTrigger: { trigger: '.tf-hero', start: 'top 78%', once: true } });
    gsap.from($$('.tf-contours path', ex), { opacity: 0, scale: .9, transformOrigin: '50% 50%', stagger: .1, duration: 1.2, scrollTrigger: { trigger: '#tf-map', start: 'top 78%', once: true } });
    window.ScrollTrigger?.create({ trigger: '#tf-map', start: 'top 60%', once: true, onEnter: () => setTimeout(walkSample, 700) });
    gsap.from($$('.tf-shots figure', ex), { y: 60, opacity: 0, stagger: .12, duration: 1.1, scrollTrigger: { trigger: '.tf-shots', start: 'top 88%', once: true } });
  } else walkSample();
}
