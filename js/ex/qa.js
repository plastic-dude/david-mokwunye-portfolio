// AutoWood's QA and critic pass, as a working miniature. Twenty-four grey-draft frames are drawn on
// canvases; the checks then read the real pixels back: mean luma for black frames, mean absolute
// frame difference for frozen frames, and the same difference spiking for where cuts actually land,
// compared against the shot plan. The critic ranks the faults and re-renders only the three worst.
import { el, state, vibrate } from '../core.js';

const N = 24, PLAN = [0, 6, 12, 18]; // 0-indexed first frames of shots 1–4 (01, 07, 13, 19)
const TW = 96, TH = 54;

// what each frame should be (shot, frame within shot) under the plan
const planned = i => { let s = 0; for (let k = 0; k < PLAN.length; k++) if (i >= PLAN[k]) s = k; return { s, t: i - PLAN[s] }; };

function bean(g, x, y, r, look = 0, blink = false, hat = true) {
  g.fillStyle = '#b9b2a6'; g.beginPath(); g.ellipse(x, y, r * .72, r, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2a2723';
  if (blink) g.fillRect(x - r * .32 + look, y - r * .18, r * .64, r * .08);
  else { g.fillRect(x - r * .3 + look, y - r * .26, r * .14, r * .22); g.fillRect(x + r * .14 + look, y - r * .26, r * .14, r * .22); }
  if (hat) { g.fillStyle = '#4a4540'; g.fillRect(x - r * .62, y - r * 1.02, r * 1.24, r * .14); g.fillRect(x - r * .4, y - r * 1.4, r * .8, r * .42); }
}
// grey-draft frames, deterministic: each shot moves a little per frame so no honest frame repeats
const LOOK = [['#d9d4ca', '#c6c0b4', .66], ['#b8b1a4', '#8f887c', .8], ['#9a9488', '#9a9488', 1], ['#e6e2d9', '#a39c8f', .58]];
function render(g, shot, t) {
  const [wall, fl, hz] = LOOK[shot];
  g.fillStyle = wall; g.fillRect(0, 0, TW, TH);
  g.fillStyle = fl; g.fillRect(0, TH * hz, TW, TH * (1 - hz));
  g.strokeStyle = 'rgba(0,0,0,.08)'; g.beginPath(); g.moveTo(TW / 3, 0); g.lineTo(TW / 3, TH); g.moveTo(TW * 2 / 3, 0); g.lineTo(TW * 2 / 3, TH); g.stroke();
  if (shot === 0) { g.fillStyle = '#a9a294'; g.fillRect(8 + t, TH * .3, 10, TH * .36); bean(g, 30 + t * 2.2, TH * .58, 7, 0, t === 3); }
  else if (shot === 1) bean(g, TW * .42 + t * 1.3, TH * .64, 17, t * .6, t === 4);
  else if (shot === 2) { bean(g, TW * .5, TH * .74 - t * .5, 28, (t - 3) * 1.1, t === 2, true); }
  else { bean(g, TW * .33 - t * .8, TH * .62, 14, 3, false); bean(g, TW * .7 + t * .8, TH * .62, 14, -3, t === 3); }
  g.fillStyle = 'rgba(42,39,35,.7)'; g.font = '7px ui-monospace,monospace'; g.fillText(`SH${shot + 1}`, 3, 8);
}

export default async function qa(node, { idle } = {}) {
  const anim = state.tier > 0 && !state.reducedMotion;
  const sheet = el('div', { class: 'qa-sheet', role: 'group', 'aria-label': 'Contact sheet, 24 frames. Press a frame to sabotage it.' });
  const runBtn = el('button', { class: 'tbtn hot', type: 'button', text: 'Run QA' });
  const critic = el('button', { class: 'tbtn', type: 'button', text: 'Critic pass · fix the 3 worst', disabled: true });
  const card = el('ul', { class: 'qa-card', 'aria-label': 'QA report' });
  const status = el('p', { class: 'ch-status qa-status', role: 'status', 'aria-live': 'polite' });
  node.append(el('div', { class: 'bench-ui' }, runBtn, critic, el('span', { text: 'Tap a frame to break it.' })), sheet, card, status);

  // the render each frame actually got: 'ok', 'black', 'frozen' (a copy of the frame before), or 'late'
  const fate = Array(N).fill('ok'); fate[9] = 'black'; fate[15] = 'frozen'; fate[18] = 'late';
  const cells = [];
  for (let i = 0; i < N; i++) {
    const c = el('canvas', { width: TW, height: TH, 'aria-hidden': 'true' });
    const b = el('button', { type: 'button', class: 'qa-f', 'aria-label': `Frame ${i + 1}` }, c, el('span', { class: 'qa-no', text: String(i + 1).padStart(2, '0') }), el('em', { class: 'qa-flag' }));
    b.addEventListener('click', () => sabotage(i));
    sheet.append(b); cells.push({ b, c, g: c.getContext('2d', { willReadFrequently: true }), flag: b.lastChild });
  }
  function paint(i) {
    const { g } = cells[i], f = fate[i], p = planned(i);
    if (f === 'black') { g.fillStyle = '#020202'; g.fillRect(0, 0, TW, TH); return; }
    if (f === 'frozen' && i > 0) { g.drawImage(cells[i - 1].c, 0, 0); return; }
    if (f === 'late') { const q = planned(i - 1); render(g, q.s, q.t + 1); return; }
    render(g, p.s, p.t);
  }

  // ---- the checks, on real pixels ----
  function measure() {
    const data = cells.map(c => c.g.getImageData(0, 0, TW, TH).data);
    const luma = data.map(d => { let s = 0; for (let k = 0; k < d.length; k += 16) s += d[k] * .2126 + d[k + 1] * .7152 + d[k + 2] * .0722; return s / (d.length / 16); });
    const diff = data.map((d, i) => { if (!i) return 255; const e = data[i - 1]; let s = 0; for (let k = 0; k < d.length; k += 8) s += Math.abs(d[k] - e[k]) + Math.abs(d[k + 1] - e[k + 1]) + Math.abs(d[k + 2] - e[k + 2]); return s / (d.length / 8) / 3; });
    const black = [], frozen = [], cuts = [];
    for (let i = 0; i < N; i++) {
      if (luma[i] < 12) { black.push(i); continue; }
      if (i && diff[i] < .5 && luma[i - 1] >= 12) frozen.push(i);
      // a cut is a big jump in the picture; a jump out of or into a black frame is the black frame's fault
      if (i && diff[i] > 14 && luma[i - 1] >= 12) cuts.push(i);
    }
    const timing = PLAN.slice(1).map(p => {
      const near = cuts.filter(c => Math.abs(c - p) <= 2).sort((a, b) => Math.abs(a - p) - Math.abs(b - p))[0];
      return { p, at: near ?? null, off: near == null ? null : near - p };
    });
    return { luma, diff, black, frozen, cuts, timing };
  }
  const nn = i => '#' + String(i + 1).padStart(2, '0');
  function report(m) {
    const items = [
      [m.black.length === 0, 'Black frames', m.black.length ? m.black.map(nn).join(', ') : 'none (mean luma ≥ 12 everywhere)'],
      [m.frozen.length === 0, 'Frozen frames', m.frozen.length ? m.frozen.map(nn).join(', ') + ' repeat the frame before, pixel for pixel' : 'none'],
      [m.timing.every(x => x.off === 0), 'Cut timing vs plan', m.timing.map(x => x.at == null ? `shot cut ${nn(x.p)} missing` : x.off ? `${nn(x.p)} lands at ${nn(x.at)} (${x.off > 0 ? '+' : ''}${x.off})` : `${nn(x.p)} on time`).join(' · ')],
    ];
    card.replaceChildren(...items.map(([ok, k, v]) => el('li', { class: ok ? 'ok' : 'bad' }, el('b', { text: ok ? 'PASS' : 'FAIL' }), el('span', { text: k }), el('small', { text: v }))));
    return items.every(x => x[0]);
  }
  function faults(m) {
    // severity: a black frame is worst, a mistimed cut next, then frozen frames
    const f = [];
    m.black.forEach(i => f.push({ i, w: 3, why: 'black frame' }));
    m.timing.forEach(x => { if (x.off) for (let i = Math.min(x.p, x.at); i < Math.max(x.p, x.at); i++) f.push({ i, w: 2, why: 'cut lands late' }); if (x.at == null) f.push({ i: x.p, w: 2, why: 'cut missing' }); });
    m.frozen.forEach(i => f.push({ i, w: 1, why: 'frozen frame' }));
    const seen = new Set(); return f.sort((a, b) => b.w - a.w || a.i - b.i).filter(x => !seen.has(x.i) && seen.add(x.i));
  }
  let busy = false, last = null;
  const wait = ms => new Promise(r => setTimeout(r, anim ? ms : 0));
  async function runQA() {
    if (busy) return; busy = true; runBtn.disabled = critic.disabled = true;
    cells.forEach(c => { c.b.classList.remove('bad', 'ok', 'worst', 'scan'); c.flag.textContent = ''; });
    const m = measure();
    const badSet = new Map(); m.black.forEach(i => badSet.set(i, 'BLACK')); m.frozen.forEach(i => badSet.set(i, 'FROZEN'));
    m.timing.forEach(x => { if (x.off) badSet.set(x.at, x.off > 0 ? 'LATE CUT' : 'EARLY CUT'); });
    // the scanner walks the sheet in order, as PySceneDetect walks a film
    for (let i = 0; i < N; i++) {
      const c = cells[i]; c.b.classList.add('scan');
      if (badSet.has(i)) { c.b.classList.add('bad'); c.flag.textContent = badSet.get(i); }
      await wait(45); c.b.classList.remove('scan');
    }
    const ok = report(m); last = m;
    status.textContent = ok ? 'QA passes: no black or frozen frames, every cut lands on its planned frame.' : `QA fails on ${badSet.size} frame${badSet.size > 1 ? 's' : ''}. Cuts detected at ${m.cuts.map(nn).join(', ')}; the plan says #07, #13, #19.`;
    if (!ok) vibrate([15, 30, 15]);
    busy = false; runBtn.disabled = false; critic.disabled = ok;
  }
  async function criticPass() {
    if (busy || !last) return; busy = true; runBtn.disabled = critic.disabled = true;
    const worst = faults(last).slice(0, 3);
    status.textContent = `Critic: "you did not make this." Worst three: ${worst.map(w => `${nn(w.i)} (${w.why})`).join(', ')}. Re-rendering only those.`;
    worst.forEach((w, k) => { cells[w.i].b.classList.add('worst'); cells[w.i].flag.textContent = `WORST ${k + 1}`; });
    await wait(900);
    for (const w of worst) {
      fate[w.i] = 'ok';
      const c = cells[w.i];
      if (anim) { c.b.classList.add('rerender'); await wait(180); paint(w.i); for (let j = w.i + 1; j < N && fate[j] === 'frozen'; j++) paint(j); await wait(220); c.b.classList.remove('rerender'); }
      else { paint(w.i); for (let j = w.i + 1; j < N && fate[j] === 'frozen'; j++) paint(j); }
      c.b.classList.remove('worst', 'bad'); c.flag.textContent = 'RE-RENDERED';
    }
    busy = false;
    await wait(400);
    runQA();
  }
  function sabotage(i) {
    if (busy) return;
    const next = { ok: 'black', black: i ? 'frozen' : 'ok', frozen: 'ok', late: 'ok' }[fate[i]];
    fate[i] = next; paint(i); for (let j = i + 1; j < N && fate[j] === 'frozen'; j++) paint(j);
    cells[i].b.classList.remove('bad', 'worst'); cells[i].flag.textContent = next === 'ok' ? '' : 'SABOTAGED';
    critic.disabled = true;
    status.textContent = `Frame ${nn(i)} is now ${next === 'ok' ? 'clean' : next}. Run QA to see if the checks notice.`;
  }
  runBtn.addEventListener('click', runQA);
  critic.addEventListener('click', criticPass);
  // the sheet is painted six frames per idle moment, so wiring it never lands as one long task
  runBtn.disabled = true;
  for (let i = 0; i < N; i += 6) { for (let j = i; j < i + 6; j++) paint(j); if (idle && i + 6 < N) await idle(); }
  runBtn.disabled = false;
  status.textContent = 'A rough cut of four shots. Something is wrong with it. Run QA.';
}
