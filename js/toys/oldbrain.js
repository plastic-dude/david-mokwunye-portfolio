// Old Brain, miniature: the same scene 40,000 years apart. Drag the seam, or whip-cut between eras.
import { el, loop, fitCanvas, rng, state } from '../core.js';

const CHALK = '#EDE6D8'; // the spec's chalk outline colour
const SCENES = {
  fire: { name: 'Staring into the light', stone: 'Watching the fire. For hours.', modern: 'Watching the phone. For hours.' },
  queue: { name: 'Waiting your turn', stone: 'Waiting for the hunters to share.', modern: 'Waiting in the bank queue.' },
  gossip: { name: 'Gossip', stone: 'Talking about whoever left the cave.', modern: 'Talking about whoever left the group chat.' },
};

export default function oldbrain(node) {
  node.append(el('p', { class: 'toy-title', text: 'Old Brain · era swap' }));
  const cv = el('canvas', { style: 'aspect-ratio:16/10;cursor:ew-resize', role: 'img', 'aria-label': 'Split scene, Stone Age on the left, modern on the right' });
  const select = el('select', { 'aria-label': 'Scenario' }); for (const [k, v] of Object.entries(SCENES)) select.append(el('option', { value: k, text: v.name }));
  const slider = el('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': 'Seam position between eras' });
  const ui = el('div', { class: 'toy-ui' }, el('label', {}, 'Scene', select), el('label', {}, 'Seam', slider), el('button', { class: 'tbtn hot', type: 'button', text: 'Whip cut', onclick: whip }));
  const ro = el('div', { class: 'readout', 'aria-live': 'polite' });
  node.append(cv, ui, ro);

  let seam = 0.5, target = 0.5, whipT = -1, t = 0;
  // limestone texture, generated once with a seeded RNG
  const tex = document.createElement('canvas'); tex.width = 320; tex.height = 200;
  { const c = tex.getContext('2d'), R = rng(40000); c.fillStyle = '#b9a586'; c.fillRect(0, 0, 320, 200);
    for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(${R() < .5 ? '90,70,50' : '240,230,210'},${R() * .12})`; const s = R() * 6 + 1; c.fillRect(R() * 320, R() * 200, s, s * (R() + .3)); }
    c.strokeStyle = 'rgba(80,60,40,.25)'; for (let i = 0; i < 14; i++) { c.beginPath(); let x = R() * 320, y = R() * 200; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - .5) * 40; y += (R() - .3) * 20; c.lineTo(x, y); } c.stroke(); } }

  const setSeam = clientX => { const r = cv.getBoundingClientRect(); target = Math.min(1, Math.max(0, (clientX - r.left) / r.width)); slider.value = Math.round(target * 100); L.kick(); };
  let drag = false;
  cv.addEventListener('pointerdown', e => { drag = true; cv.setPointerCapture(e.pointerId); setSeam(e.clientX); });
  cv.addEventListener('pointermove', e => { if (drag) setSeam(e.clientX); });
  cv.addEventListener('pointerup', () => { drag = false; });
  slider.addEventListener('input', () => { target = slider.value / 100; L.kick(); });
  select.addEventListener('change', () => { caption(); L.kick(); });
  function whip() { whipT = 0; target = seam > 0.5 ? 0 : 1; slider.value = target * 100; L.kick(); }
  function caption() { const s = SCENES[select.value]; ro.innerHTML = `<b>40,000 years ago:</b> ${s.stone} &nbsp; <b>Today:</b> ${s.modern} &nbsp;Same brain.`; }
  caption();

  const L = loop(cv, dt => {
    t += dt;
    seam += (target - seam) * (state.reducedMotion ? 1 : Math.min(1, dt * (whipT >= 0 ? 14 : 10)));
    if (whipT >= 0) { whipT += dt; if (whipT > .5) whipT = -1; }
    draw();
  });

  function figure(c, x, y, s, pose, era, flip = 1) {
    // a painted figure: pigment fill + chalk outline (the spec rejects figures without one)
    const fill = era === 'stone' ? '#8a3b1d' : '#2f3a4a';
    c.save(); c.translate(x, y); c.scale(s * flip, s); c.lineCap = 'round'; c.lineJoin = 'round';
    const path = () => {
      c.beginPath(); c.arc(0, -78, 13, 0, 7); c.moveTo(-14, -60);
      if (pose === 'sit') { c.ellipse(0, -42, 15, 22, -.2, 0, 7); }
      else c.ellipse(0, -40, 13, 26, 0, 0, 7);
    };
    const limbs = () => {
      c.beginPath();
      if (pose === 'sit') { c.moveTo(4, -50); c.lineTo(30, -40); c.lineTo(42, -48); c.moveTo(-4, -22); c.lineTo(26, -18); c.lineTo(30, 0); c.moveTo(-8, -20); c.lineTo(14, -10); c.lineTo(16, 2); }
      else if (pose === 'stand') { c.moveTo(-6, -16); c.lineTo(-10, 2); c.moveTo(6, -16); c.lineTo(10, 2); c.moveTo(-10, -52); c.lineTo(-20, -28); c.moveTo(10, -52); c.lineTo(24, -36); }
      else { c.moveTo(-6, -16); c.lineTo(-10, 2); c.moveTo(6, -16); c.lineTo(10, 2); c.moveTo(10, -50); c.lineTo(30, -58 + Math.sin(t * 6) * 4); c.moveTo(-10, -50); c.lineTo(-18, -30); }
    };
    c.strokeStyle = CHALK; c.lineWidth = 10; limbs(); c.stroke(); path(); c.lineWidth = 6; c.stroke();
    c.strokeStyle = fill; c.lineWidth = 6; limbs(); c.stroke(); c.fillStyle = fill; path(); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(5, -80, 3.2, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(6, -80, 1.4, 0, 7); c.fill();
    c.restore();
  }

  function scene(c, w, h, era) {
    const k = select.value, gy = h * .82, s = h / 230;
    if (era === 'stone') { c.drawImage(tex, 0, 0, w, h); c.fillStyle = 'rgba(60,40,25,.25)'; c.fillRect(0, gy, w, h - gy); }
    else { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d7dde6'); g.addColorStop(1, '#aeb8c6'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#8e99a8'; c.fillRect(0, gy, w, h - gy); }
    if (k === 'fire') {
      figure(c, w * .32, gy, s, 'sit', era);
      if (era === 'stone') { for (let i = 0; i < 5; i++) { const fl = Math.sin(t * 9 + i) * 6; c.fillStyle = i % 2 ? '#e5aa42' : '#c2491d'; c.beginPath(); c.moveTo(w * .55 - 20 + i * 9, gy); c.lineTo(w * .55 - 14 + i * 9, gy - 40 - fl - (i === 2 ? 20 : 0)); c.lineTo(w * .55 - 8 + i * 9, gy); c.fill(); } }
      else { c.save(); c.translate(w * .32 + 44 * s, gy - 48 * s); c.rotate(-.3); c.fillStyle = '#111'; c.fillRect(-6 * s, -11 * s, 12 * s, 22 * s); c.fillStyle = `rgba(159,227,220,${.8 + Math.sin(t * 3) * .2})`; c.fillRect(-5 * s, -10 * s, 10 * s, 18 * s); c.restore();
        const gl = c.createRadialGradient(w * .32 + 44 * s, gy - 48 * s, 2, w * .32 + 44 * s, gy - 48 * s, 70 * s); gl.addColorStop(0, 'rgba(159,227,220,.45)'); gl.addColorStop(1, 'rgba(159,227,220,0)'); c.fillStyle = gl; c.fillRect(0, 0, w, h); }
    } else if (k === 'queue') {
      for (let i = 0; i < 4; i++) figure(c, w * (.2 + i * .16), gy, s * (i === 3 ? 1.05 : .9), 'stand', era);
      if (era === 'stone') { c.fillStyle = '#5a2a14'; c.beginPath(); c.ellipse(w * .86, gy - 40 * s, 42 * s, 30 * s, 0, 0, 7); c.fill(); c.fillRect(w * .86 - 34 * s, gy - 22 * s, 8 * s, 22 * s); c.fillRect(w * .86 + 22 * s, gy - 22 * s, 8 * s, 22 * s); c.strokeStyle = CHALK; c.lineWidth = 3; c.beginPath(); c.moveTo(w * .86 - 40 * s, gy - 50 * s); c.quadraticCurveTo(w * .86 - 60 * s, gy - 10 * s, w * .86 - 50 * s, gy - 4 * s); c.stroke(); }
      else { c.fillStyle = '#1f3b63'; c.fillRect(w * .8, gy - 110 * s, 80 * s, 110 * s); c.fillStyle = '#fff'; c.font = `${12 * s}px system-ui`; c.fillText('BANK', w * .8 + 18 * s, gy - 90 * s); c.fillStyle = '#e07a4f'; c.fillText('1 of 4 open', w * .8 + 6 * s, gy - 70 * s); }
    } else {
      figure(c, w * .3, gy, s, 'talk', era); figure(c, w * .56, gy, s, 'talk', era, -1);
      c.fillStyle = era === 'stone' ? 'rgba(237,230,216,.7)' : '#fff';
      for (const [x, y, wd] of [[.36, .25, 70], [.5, .14, 90]]) { c.beginPath(); c.ellipse(w * x, h * y, wd * s / 2, 16 * s, 0, 0, 7); c.fill(); }
      c.fillStyle = era === 'stone' ? '#8a3b1d' : '#2f3a4a'; c.font = `${12 * s}px ui-monospace,monospace`;
      c.fillText(era === 'stone' ? '◯ ▲ ◯' : 'did u see', w * .36 - 26 * s, h * .25 + 4 * s); c.fillText(era === 'stone' ? '▲▲ ◯ ✋' : 'who left?? 👀', w * .5 - 38 * s, h * .14 + 4 * s);
    }
    // handprint stamp, the Old Brain era portal
    if (era === 'stone') { c.fillStyle = 'rgba(138,59,29,.35)'; c.save(); c.translate(w * .9, h * .16); c.beginPath(); c.ellipse(0, 6, 10, 12, 0, 0, 7); c.fill(); for (let i = 0; i < 5; i++) { c.save(); c.rotate(-.8 + i * .4); c.fillRect(-2.5, -22, 5, 16); c.restore(); } c.restore(); }
  }

  function draw() {
    const { ctx, w, h } = fitCanvas(cv, 1.5);
    const x = Math.round(seam * w);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x, h); ctx.clip(); scene(ctx, w, h, 'stone'); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(x, 0, w - x, h); ctx.clip(); scene(ctx, w, h, 'modern'); ctx.restore();
    if (whipT >= 0 && !state.reducedMotion) { ctx.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 24; i++) ctx.fillRect(0, (i * 37 + whipT * 900) % h, w, 2); }
    ctx.fillStyle = CHALK; ctx.fillRect(x - 1.5, 0, 3, h);
    ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.arc(x, h / 2, 16, 0, 7); ctx.fill(); ctx.strokeStyle = CHALK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = CHALK; ctx.font = '12px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText('⟷', x, h / 2 + 4);
    ctx.font = '11px ui-monospace,monospace'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(5,6,10,.7)';
    if (x > 90) ctx.fillText('40,000 YEARS AGO', 10, h - 10);
    ctx.textAlign = 'right'; if (w - x > 60) ctx.fillText('TODAY', w - 10, h - 10);
  }
  L.kick();
}
