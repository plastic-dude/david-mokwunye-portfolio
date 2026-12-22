// Repo galaxy: every publishable repository as a star, sized by real code bytes (log scale), clustered by theme.
import { el, loop, fitCanvas, rng, state } from '../core.js';
import { REPOS, THEMES } from '../data.js';

export default function galaxy(node) {
  node.append(el('p', { class: 'toy-title', text: `Repo galaxy · ${REPOS.length} stars` }));
  const cv = el('canvas', { style: 'height:min(72vh,560px);cursor:pointer', role: 'img', 'aria-label': 'Repositories as stars, grouped by theme' });
  const legend = el('div', { class: 'toy-ui' });
  const active = new Set(Object.keys(THEMES));
  for (const [k, v] of Object.entries(THEMES)) {
    const b = el('button', { class: 'tbtn', type: 'button', 'aria-pressed': 'true', style: `border-color:${v.c}`, text: v.name });
    b.onclick = () => { active.has(k) ? active.delete(k) : active.add(k); if (!active.size) Object.keys(THEMES).forEach(x => active.add(x)); legend.querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', String(active.has(Object.keys(THEMES)[i])))); L.kick(); };
    legend.append(b);
  }
  const pick = el('select', { 'aria-label': 'Choose a repository' }); pick.append(el('option', { value: '', text: 'Find a repo…' }));
  REPOS.slice().sort((a, b) => a.n.localeCompare(b.n)).forEach(r => pick.append(el('option', { value: r.n, text: r.n })));
  legend.append(pick);
  const card = el('div', { class: 'readout', 'aria-live': 'polite' });
  node.append(cv, legend, card);

  const keys = Object.keys(THEMES), R = rng(69);
  const stars = REPOS.map(r => {
    const ti = keys.indexOf(r.t), members = REPOS.filter(x => x.t === r.t), j = members.indexOf(r);
    const ca = ti / keys.length * Math.PI * 2 - Math.PI / 2;
    const a = j * 2.4 + R() * .4, d = 0.04 + Math.sqrt(j + 1) * 0.045;
    return { r, cx: Math.cos(ca) * .3, cy: Math.sin(ca) * .3, a, d, size: 2 + Math.log10(r.b + 10) * 1.3, tw: R() * 6 };
  });
  let rot = 0, sel = null, hover = null, W = 1, H = 1;
  const pos = s => { const ang = s.a + rot * (0.6 + s.d); return [W / 2 + (s.cx + Math.cos(ang) * s.d) * Math.min(W, H * 1.6), H / 2 + (s.cy * 1.1 + Math.sin(ang) * s.d * .8) * H]; };
  const hit = e => { const rc = cv.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top; let best = null, bd = 26; for (const s of stars) { if (!active.has(s.r.t)) continue; const [sx, sy] = pos(s), d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = s; } } return best; };
  cv.addEventListener('pointermove', e => { const h = hit(e); if (h !== hover) { hover = h; L.kick(); } });
  cv.addEventListener('click', e => { const h = hit(e); if (h) choose(h); });
  pick.addEventListener('change', () => { const s = stars.find(x => x.r.n === pick.value); if (s) choose(s); });
  function choose(s) {
    sel = s; const r = s.r, th = THEMES[r.t];
    card.innerHTML = '';
    card.append(el('b', { text: r.n }), ` · ${th.name} · since ${r.c} · ${r.p ? 'private (sealed)' : 'public'} · ${r.b ? (r.b / 1024).toFixed(0) + ' KB of code' : 'docs/config only'}${r.l ? ' · mostly ' + r.l : ''}. ${r.d} `);
    if (r.u) card.append(el('a', { href: r.u, rel: 'noopener', text: r.u.includes('github.com') ? 'Open repo' : 'Open live' }));
    L.kick();
  }
  card.textContent = 'Tap a star. Sealed stars are private code: described, never linked.';

  const L = loop(cv, dt => { if (!state.reducedMotion) rot += dt * 0.03; draw(); });
  function draw() {
    const fc = fitCanvas(cv, 1.5), ctx = fc.ctx; W = fc.w; H = fc.h;
    ctx.fillStyle = '#04050a'; ctx.fillRect(0, 0, W, H);
    // constellation lines per theme, ordered by creation date
    for (const k of keys) {
      if (!active.has(k)) continue;
      const ss = stars.filter(s => s.r.t === k); ctx.strokeStyle = THEMES[k].c + '33'; ctx.lineWidth = 1; ctx.beginPath();
      ss.forEach((s, i) => { const [x, y] = pos(s); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
      const s0 = ss[0]; if (s0) { ctx.fillStyle = THEMES[k].c; ctx.font = '600 10.5px ui-monospace,monospace'; ctx.textAlign = 'center';
        // keep each constellation's name fully inside the frame, clear of the title row and the legend
        const name = THEMES[k].name.toUpperCase(), tw = ctx.measureText(name).width;
        const lx = Math.min(W - tw / 2 - 10, Math.max(tw / 2 + 10, W / 2 + s0.cx * Math.min(W, H * 1.6) * 1.55));
        const ly = Math.min(H - 30, Math.max(40, H / 2 + s0.cy * 1.1 * H * 1.45));
        ctx.fillText(name, lx, ly); }
    }
    const now = performance.now() / 1000;
    for (const s of stars) {
      if (!active.has(s.r.t)) continue;
      const [x, y] = pos(s), c = THEMES[s.r.t].c, tw = state.reducedMotion ? 1 : .8 + .2 * Math.sin(now * 2 + s.tw);
      const g = ctx.createRadialGradient(x, y, 0, x, y, s.size * 3.2); g.addColorStop(0, c + 'aa'); g.addColorStop(1, c + '00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s.size * 3.2 * tw, 0, 7); ctx.fill();
      ctx.fillStyle = s.r.p ? c : '#ffffff'; ctx.beginPath(); ctx.arc(x, y, s.size * .55, 0, 7); ctx.fill();
      if (!s.r.p || s.r.u) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, s.size + 2, 0, 7); ctx.stroke(); }
      if (s === hover || s === sel) { ctx.fillStyle = '#e9f1ef'; ctx.font = '11px ui-monospace,monospace'; ctx.textAlign = 'left'; ctx.fillText(s.r.n, x + s.size + 6, y + 4); }
    }
    ctx.fillStyle = '#6b7884'; ctx.font = '10px ui-monospace,monospace'; ctx.textAlign = 'left';
    ctx.fillText(W < 520 ? 'ringed = opens · size = code bytes' : 'ringed = opens (live or public) · size = code bytes, log scale', 10, H - 10);
  }
  L.kick();
}
