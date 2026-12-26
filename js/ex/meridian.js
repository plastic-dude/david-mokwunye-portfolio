// Meridian Aces (Artefact 13): its preset rule as a working miniature. Every preset draws the same scene
// (dawn sky, the Meridian Sea, the carrier group, the Kestrel); lower presets only draw it more cheaply:
// fewer canvas pixels (render scale), fewer spray particles, softer shadows. Low is pixelated on purpose,
// the way a 0.5 render scale looks on integrated graphics. Drawn only while on screen (core.loop).
import { $, $$, state, loop, scrollState } from '../core.js';

const PRESETS = {
  low: { scale: .45, spray: 20, clouds: 3, shadow: 0, glow: false, text: 'Low: 0.45 render scale, few spray particles, no shadows. Same models, sky and ocean.' },
  medium: { scale: .7, spray: 50, clouds: 5, shadow: 6, glow: false, text: 'Medium: 0.7 render scale, half the spray, soft shadows.' },
  high: { scale: 1, spray: 90, clouds: 7, shadow: 2, glow: false, text: 'High: full render scale, sharp shadows, full spray.' },
  ultra: { scale: 1, spray: 160, clouds: 9, shadow: 1, glow: true, text: 'Ultra: full scale plus extra spray and afterburner glow (Forward+ on a strong GPU).' },
};

export default function meridian(ex) {
  const cv = $('#ma-canvas', ex), ctx = cv.getContext('2d'), read = $('#ma-read', ex), spd = $('#ma-spd', ex), alt = $('#ma-alt', ex), lock = $('#ma-lock', ex);
  let P = PRESETS[state.tier <= 1 ? 'medium' : 'high'], seed = 7, t = 0, lockT = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spray = Array.from({ length: 160 }, () => ({ x: rnd(), y: rnd(), v: .3 + rnd() * .7 }));
  const clouds = Array.from({ length: 9 }, () => ({ x: rnd(), y: .1 + rnd() * .3, s: .5 + rnd(), v: .004 + rnd() * .01 }));
  function size() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, state.tier <= 1 ? 1.25 : 2);
    cv.width = Math.max(64, Math.round(r.width * dpr * P.scale)); cv.height = Math.max(36, Math.round(r.width * 9 / 16 * dpr * P.scale));
    cv.classList.toggle('px', P.scale < .6);
  }
  function frame(dt) {
    t += dt; const W = cv.width, H = cv.height, hz = H * .56;
    // sky, sun, sea
    const sky = ctx.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#0d1b33'); sky.addColorStop(.6, '#3b4f78'); sky.addColorStop(1, '#f2a65e');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, hz);
    const sun = ctx.createRadialGradient(W * .72, hz, 0, W * .72, hz, H * .5); sun.addColorStop(0, 'rgba(255,214,150,.95)'); sun.addColorStop(.15, 'rgba(255,170,90,.45)'); sun.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, hz);
    const sea = ctx.createLinearGradient(0, hz, 0, H); sea.addColorStop(0, '#5b5f73'); sea.addColorStop(.25, '#243049'); sea.addColorStop(1, '#0b1322');
    ctx.fillStyle = sea; ctx.fillRect(0, hz, W, H - hz);
    ctx.strokeStyle = 'rgba(255,200,140,.28)'; ctx.lineWidth = Math.max(1, H / 300);
    for (let i = 0; i < 14; i++) { const y = hz + (i / 14) ** 1.6 * (H - hz); const off = (t * 20 * (1 + i * .3)) % 40; ctx.beginPath(); for (let x = -40 + off; x < W; x += 40) { ctx.moveTo(x, y); ctx.lineTo(x + 14 + i, y); } ctx.stroke(); }
    // clouds
    ctx.fillStyle = 'rgba(255,220,200,.16)';
    for (let i = 0; i < P.clouds; i++) { const c = clouds[i]; c.x = (c.x + c.v * dt) % 1.2; const x = (c.x - .1) * W, y = c.y * hz; ctx.beginPath(); ctx.ellipse(x, y, W * .08 * c.s, H * .02 * c.s, 0, 0, 6.283); ctx.fill(); }
    // the carrier group on the horizon, with its shadow (sharpness by preset)
    const cx = W * .3;
    if (P.shadow) { ctx.save(); if (state.tier >= 2) ctx.filter = `blur(${P.shadow * W / 640}px)`; ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(cx - W * .09, hz + H * .012, W * .18, H * .01); ctx.restore(); }
    ctx.fillStyle = '#1a1f2c';
    ctx.beginPath(); ctx.moveTo(cx - W * .09, hz); ctx.lineTo(cx + W * .09, hz); ctx.lineTo(cx + W * .1, hz - H * .012); ctx.lineTo(cx - W * .095, hz - H * .012); ctx.fill();
    ctx.fillRect(cx + W * .04, hz - H * .03, W * .012, H * .02);
    [[.1, .5], [.5, .6]].forEach(([fx, s]) => { const x = W * fx; ctx.fillRect(x - W * .025 * s, hz - H * .008, W * .05 * s, H * .008); });
    // the Kestrel: banking gently, afterburner flickering
    const bank = Math.sin(t * .8) * .12, kx = W * .55 + Math.sin(t * .6) * W * .04, ky = H * .7 + Math.cos(t * .9) * H * .03, s = W / 640;
    ctx.save(); ctx.translate(kx, ky); ctx.rotate(bank); ctx.scale(s, s);
    if (P.glow) { const g = ctx.createRadialGradient(-62, 0, 0, -62, 0, 40); g.addColorStop(0, 'rgba(255,180,90,.8)'); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.fillRect(-110, -40, 90, 80); }
    ctx.fillStyle = `rgba(255,${150 + Math.random() * 60 | 0},80,.9)`; ctx.beginPath(); ctx.moveTo(-58, -4); ctx.lineTo(-74 - Math.random() * 10, 0); ctx.lineTo(-58, 4); ctx.fill();
    ctx.fillStyle = '#c9d4dc'; ctx.strokeStyle = '#0b1420'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(60, 0); ctx.lineTo(20, -5); ctx.lineTo(-10, -32); ctx.lineTo(-22, -32); ctx.lineTo(-16, -6); ctx.lineTo(-48, -5); ctx.lineTo(-60, -16); ctx.lineTo(-64, -15); ctx.lineTo(-58, 0); ctx.lineTo(-64, 15); ctx.lineTo(-60, 16); ctx.lineTo(-48, 5); ctx.lineTo(-16, 6); ctx.lineTo(-22, 32); ctx.lineTo(-10, 32); ctx.lineTo(20, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7dffb2'; ctx.beginPath(); ctx.ellipse(28, 0, 9, 3, 0, 0, 6.283); ctx.fill();
    ctx.restore();
    // spray off the sea
    ctx.fillStyle = 'rgba(230,240,255,.55)';
    for (let i = 0; i < P.spray; i++) { const p = spray[i]; p.x -= p.v * dt * .25; if (p.x < 0) p.x += 1; const x = p.x * W, y = hz + (.15 + p.y * .85) * (H - hz); ctx.fillRect(x, y, Math.max(1, W / 400), Math.max(1, W / 400)); }
    // a Rook ahead; the radar locks every few seconds
    const rx = W * .82 + Math.sin(t * 1.3) * W * .03, ry = H * .32 + Math.cos(t) * H * .03;
    ctx.fillStyle = '#20242e'; ctx.beginPath(); ctx.moveTo(rx - 8 * s, ry); ctx.lineTo(rx + 8 * s, ry - 2 * s); ctx.lineTo(rx + 8 * s, ry + 2 * s); ctx.fill();
    lockT += dt; const locked = (lockT % 6) > 3.2;
    if (locked) { ctx.strokeStyle = '#ffb347'; ctx.lineWidth = Math.max(1, s * 1.5); ctx.strokeRect(rx - 14 * s, ry - 14 * s, 28 * s, 28 * s); }
    lock.classList.toggle('on', locked && !state.reducedMotion);
    spd.textContent = String(412 + Math.round(Math.sin(t * .7) * 18)); alt.textContent = String(1800 + Math.round(Math.cos(t * .5) * 120));
  }
  function choose(name) {
    P = PRESETS[name]; size(); read.textContent = P.text;
    $$('.ma-presets button', ex).forEach(b => { const on = b.dataset.p === name; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    frame(0); L.kick();
  }
  $$('.ma-presets button', ex).forEach(b => b.addEventListener('click', () => choose(b.dataset.p)));
  // lean phones: 15 drawings a second, and none at all while the page is being scrolled
  let skip = 0, acc = 0;
  const L = state.tier === 0 ? { kick() {} } : loop(cv, dt => {
    if (state.tier <= 1) { acc += dt; if (performance.now() - scrollState.at < 250 || (skip ^= 1)) return; dt = acc; acc = 0; }
    frame(dt);
  });
  new ResizeObserver(() => { size(); frame(0); }).observe(cv);
  choose(state.tier <= 1 ? 'medium' : 'high');
}
