// Coin Kit's render rule, as a working miniature: a frame is cut into chunks, each chunk is rendered
// by two "runners" separately, and every chunk's pixels are hashed. Seeded randomness means the
// hashes match; switch the seed off and they do not. (Coin Kit writes framemd5 per chunk; the
// browser has no MD5, so this uses SHA-256 over the raw RGBA.)
import { el, rng, state } from '../core.js';

const CHUNKS = 6, W = 320, H = 180;

// The scene: a dusk sky, a gold coin narrator turning on its edge, a bean on a ledge, and film grain.
function scene(ctx, frame, rand) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b1530'); g.addColorStop(.6, '#5a3550'); g.addColorStop(1, '#e09a52');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2a1c18'; ctx.fillRect(0, H * .78, W, H * .22);
  // bean actor
  ctx.fillStyle = '#c9a27a'; ctx.beginPath(); ctx.ellipse(232, 118, 15, 24, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#1b120d'; ctx.fillRect(225, 108, 3, 4); ctx.fillRect(236, 108, 3, 4);
  // the coin turns: its width is the cosine of the angle
  const a = frame / 60 * Math.PI * 2, w = Math.max(.08, Math.abs(Math.cos(a)));
  const cx = 116, cy = 92 + Math.sin(a * 2) * 4;
  ctx.fillStyle = '#8a5a10'; ctx.beginPath(); ctx.ellipse(cx + 3, cy, 34 * w, 34, 0, 0, 7); ctx.fill();
  const cg = ctx.createRadialGradient(cx - 10 * w, cy - 12, 4, cx, cy, 36); cg.addColorStop(0, '#fff3b0'); cg.addColorStop(.5, '#f2c23a'); cg.addColorStop(1, '#a8740e');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(cx, cy, 34 * w, 34, 0, 0, 7); ctx.fill();
  if (w > .35) { ctx.fillStyle = '#5b3a06'; ctx.fillRect(cx - 9 * w, cy - 6, 4 * w, 6); ctx.fillRect(cx + 5 * w, cy - 6, 4 * w, 6); }
  // grain: every pixel decision comes from the random source handed in
  for (let i = 0; i < 900; i++) { const x = rand() * W | 0, y = rand() * H | 0, v = rand() * 255 | 0; ctx.fillStyle = `rgba(${v},${v},${v},.16)`; ctx.fillRect(x, y, 1, 1); }
}

async function hashChunk(ctx, k) {
  const y0 = Math.round(k * H / CHUNKS), y1 = Math.round((k + 1) * H / CHUNKS);
  const px = ctx.getImageData(0, y0, W, y1 - y0).data;
  const d = await crypto.subtle.digest('SHA-256', px);
  return Array.from(new Uint8Array(d).slice(0, 5), b => b.toString(16).padStart(2, '0')).join('');
}

export default function chunks(node) {
  const gsap = window.gsap, anim = gsap && state.tier > 0;
  const cv = el('canvas', { width: W, height: H, class: 'ck-frame', role: 'img', 'aria-label': 'A rendered frame: a gold coin narrator and a bean at dusk' });
  const scan = el('i', { class: 'ck-scan', 'aria-hidden': 'true' });
  const table = el('div', { class: 'ck-table', role: 'table', 'aria-label': 'Chunk hashes from two runners' });
  const verdict = el('p', { class: 'ck-verdict', role: 'status', 'aria-live': 'polite' });
  const seedBox = el('input', { type: 'checkbox', checked: true, id: 'ck-seed' });
  const frame = el('input', { type: 'range', min: 0, max: 59, value: 7, 'aria-label': 'Frame number' });
  const go = el('button', { class: 'tbtn hot', type: 'button', text: 'Render on two runners' });
  node.append(
    el('div', { class: 'ck-grid' }, el('div', { class: 'ck-stage' }, cv, scan), table),
    el('div', { class: 'bench-ui' }, go, el('label', {}, seedBox, ' seeded randomness'), el('label', {}, 'frame ', frame)),
    verdict);
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const off = document.createElement('canvas'); off.width = W; off.height = H; const octx = off.getContext('2d', { willReadFrequently: true });
  table.append(el('div', { class: 'ck-row ck-head', role: 'row' }, el('span', { role: 'columnheader', text: 'chunk' }), el('span', { role: 'columnheader', text: 'runner A' }), el('span', { role: 'columnheader', text: 'runner B' }), el('span', { role: 'columnheader', text: '' })));
  const cells = [];
  for (let k = 0; k < CHUNKS; k++) {
    const a = el('code', { role: 'cell', text: '·····' }), b = el('code', { role: 'cell', text: '·····' }), m = el('span', { role: 'cell', class: 'ck-m' });
    table.append(el('div', { class: 'ck-row', role: 'row' }, el('span', { role: 'cell', text: `${k + 1}/${CHUNKS}` }), a, b, m));
    cells.push({ a, b, m });
  }
  const source = seeded => seeded ? rng(4242 + +frame.value) : Math.random;
  // each runner renders the whole frame but keeps only its chunk, starting from the same seed,
  // exactly like a CI matrix job that is handed a frame range
  async function runner(target, k) {
    const y0 = Math.round(k * H / CHUNKS), y1 = Math.round((k + 1) * H / CHUNKS);
    octx.save(); octx.beginPath(); octx.rect(0, y0, W, y1 - y0); octx.clip(); scene(octx, +frame.value, source(seedBox.checked)); octx.restore();
    const h = await hashChunk(octx, k);
    if (target) target.drawImage(off, 0, y0, W, y1 - y0, 0, y0, W, y1 - y0);
    return h;
  }
  let busy = false;
  async function render() {
    if (busy || !crypto?.subtle) { if (!crypto?.subtle) verdict.textContent = 'WebCrypto is unavailable here, so the chunks cannot be hashed.'; return; }
    busy = true; go.disabled = true;
    cells.forEach(c => { c.a.textContent = c.b.textContent = '·····'; c.m.textContent = ''; c.m.className = 'ck-m'; });
    ctx.fillStyle = '#05070c'; ctx.fillRect(0, 0, W, H);
    let same = 0;
    for (let k = 0; k < CHUNKS; k++) {
      if (anim) gsap.fromTo(scan, { top: `${k / CHUNKS * 100}%`, height: `${100 / CHUNKS}%`, opacity: 1 }, { opacity: .25, duration: .32, ease: 'power2.out' });
      const ha = await runner(ctx, k); cells[k].a.textContent = ha;
      if (anim) await new Promise(r => setTimeout(r, 90));
      const hb = await runner(null, k); cells[k].b.textContent = hb;
      const ok = ha === hb; same += ok;
      cells[k].m.textContent = ok ? '✓' : '✗'; cells[k].m.classList.add(ok ? 'ok' : 'bad');
      if (anim) { gsap.from(cells[k].m, { scale: 2.4, opacity: 0, duration: .45, ease: 'back.out(3)' }); await new Promise(r => setTimeout(r, 120)); }
    }
    if (anim) gsap.to(scan, { opacity: 0, duration: .3 });
    verdict.textContent = same === CHUNKS
      ? `${CHUNKS}/${CHUNKS} chunks identical on both runners. Same seed, same pixels, same hash: chunks can be rendered anywhere and stitched.`
      : `${same}/${CHUNKS} chunks match. Unseeded grain gives each runner different pixels, so the stitched film would flicker at every seam. Coin Kit seeds every random.`;
    busy = false; go.disabled = false;
  }
  go.addEventListener('click', render);
  seedBox.addEventListener('change', render);
  let ft = 0; frame.addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(render, 250); });
  // a first silent pass so the frame is never blank
  scene(ctx, +frame.value, rng(4242 + +frame.value));
  verdict.textContent = 'One frame, six chunks, two runners. Press render.';
}
