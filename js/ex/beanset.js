// Shotcraft on set: a shot size is solved to a camera distance for the lens (16:9 on a 36 mm gate,
// vertical gate 20.25 mm: distance = covered height × focal length ÷ 20.25). The frame is a real
// level pinhole projection, so the backdrop grows as a longer lens walks the camera back. A small
// rule-based critic judges the result. The bean has stick arms and Shotcraft's eight arm gestures.
import { el, state } from '../core.js';

const NS = 'http://www.w3.org/2000/svg';
const GATE_V = 20.25, EYE = 66, HAT = 110;
// covered frame height in cm of bean; how the frame is placed (eye line or headroom or floor)
const SIZES = [
  ['ECU', 'extreme close-up', 18, 'eye'], ['CU', 'close-up', 40, 'eye'], ['MCU', 'medium close-up', 54, 'eye'],
  ['MS', 'medium shot', 80, 'head'], ['MLS', 'medium long shot', 105, 'head'], ['FS', 'full shot', 135, 'head'],
  ['WS', 'wide shot', 320, 'floor'], ['EWS', 'extreme wide', 1100, 'floor'],
];
const LENSES = [14, 24, 35, 50, 85, 135, 200];
const JOINTS = [[6, 'ankles'], [25, 'hips'], [44, 'elbows']];
// poses: [left shoulder, left elbow, right shoulder, right elbow] in degrees (screen left / right)
const REST = [12, 6, -12, -6];
const GESTURES = {
  wave: [[[12, 6, -150, -20], .3], [[12, 6, -150, 30], .18], [[12, 6, -150, -25], .18], [[12, 6, -150, 30], .18], [[12, 6, -150, -20], .18], [REST, .4]],
  point: [[[12, 6, -88, 0], .25], [[12, 6, -92, 0], .7], [REST, .35]],
  'spread hands': [[[62, 34, -62, -34], .3], [[66, 40, -66, -40], .6], [REST, .35]],
  'wipe brow': [[[12, 6, -150, -95], .3], [[12, 6, -178, -85], .35], [[12, 6, -140, -100], .3], [REST, .35]],
  'tip hat': [[[12, 6, -165, -42], .3, 1], [[12, 6, -158, -42], .35, 1], [REST, .4, 0]],
  clap: [[[-28, -70, 28, 70], .2], [[-6, -70, 6, 70], .12], [[-28, -70, 28, 70], .12], [[-6, -70, 6, 70], .12], [[-28, -70, 28, 70], .12], [[-6, -70, 6, 70], .12], [REST, .35]],
  'hands up': [[[165, 8, -165, -8], .3], [[170, 4, -170, -4], .6], [REST, .4]],
  'shake fist': [[[12, 6, -140, -70], .22], [[12, 6, -132, -60], .08], [[12, 6, -144, -74], .08], [[12, 6, -132, -60], .08], [[12, 6, -144, -74], .08], [[12, 6, -132, -60], .08], [REST, .35]],
};
const GOLD = [
  ['fly', 'A fly lands on the hat brim.', 'A held beat needs one small thing to watch.'],
  ['look', 'The bean glances at the lens, once.', 'Breaking the fourth wall once is a joke; twice is a habit.'],
  ['bob', 'The hat lands a beat after the bean does.', 'Delayed follow-through reads as weight.'],
  ['mote', 'A dust mote drifts through the window light.', 'Air you can see makes the room real.'],
  ['hold', 'Twelve frames of silence before the line.', 'The pause is where the audience leans in.'],
];

const s = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); kids.forEach(c => n.append(c)); return n; };

export default function beanset(node) {
  const gsap = window.gsap, anim = !!gsap && state.tier > 0 && !state.reducedMotion;
  // ---- the frame ----
  const frame = s('svg', { viewBox: '0 0 160 90', class: 'bs-frame', role: 'img', 'aria-label': 'Grey-draft frame of a bean actor' });
  const wall = s('g'), plant = s('g'), floor = s('path', { fill: '#bdb6a8' }), wallBase = s('line', { stroke: '#a59d8e', 'stroke-width': '.6' });
  wall.append(s('rect', { x: -60, y: -210, width: 100, height: 120, fill: '#e9e4d8', stroke: '#9c9484', 'stroke-width': 3 }), s('path', { d: 'M-10 -210V-90M-60 -150H40', stroke: '#9c9484', 'stroke-width': 2.4 }), s('path', { d: 'M-50 -205 L30 -95', stroke: 'rgba(255,255,255,.55)', 'stroke-width': 14 }));
  plant.append(s('rect', { x: -14, y: -36, width: 28, height: 36, fill: '#8d8578' }), s('path', { d: 'M0 -36C-30 -70-26-110 0-120C26-110 30-70 0-36ZM0-40C-50-60-60-90-46-100M0-40C50-60 60-90 46-100', fill: '#9fa58f', stroke: '#7c826d', 'stroke-width': 2 }));
  const mote = s('circle', { r: 1.6, fill: '#fff', opacity: 0 });
  const arm = side => {
    const fore = s('g', {}, s('line', { x1: 0, y1: 0, x2: 0, y2: 12, stroke: '#2e2a25', 'stroke-width': 2.2, 'stroke-linecap': 'round' }), s('circle', { cx: 0, cy: 13.5, r: 3.6, fill: '#f4f0e6', stroke: '#2e2a25', 'stroke-width': 1.4 }));
    const upper = s('g', {}, s('line', { x1: 0, y1: 0, x2: 0, y2: 14, stroke: '#2e2a25', 'stroke-width': 2.2, 'stroke-linecap': 'round' }), fore);
    const sh = s('g', { transform: `translate(${side * 19} ${-56})` }, upper);
    return { sh, upper, fore };
  };
  const L = arm(-1), R = arm(1);
  const eyes = s('g', {}, s('rect', { x: -9, y: -69, width: 3.4, height: 6, rx: 1.6, fill: '#26231f' }), s('rect', { x: 5.6, y: -69, width: 3.4, height: 6, rx: 1.6, fill: '#26231f' }));
  const hat = s('g', {}, s('rect', { x: -21, y: -84, width: 42, height: 3.4, rx: 1.4, fill: '#3b3732' }), s('rect', { x: -13, y: -110, width: 26, height: 27, rx: 2, fill: '#3b3732' }), s('rect', { x: -13, y: -90, width: 26, height: 3, fill: '#a39a8a' }));
  const fly = s('g', { opacity: 0 }, s('circle', { r: 1.2, fill: '#1d1b18' }), s('ellipse', { cx: -1.2, cy: -1.2, rx: 1.4, ry: .8, fill: 'rgba(255,255,255,.7)' }));
  const body = s('g', {},
    s('path', { d: 'M-8 -25V-5M8 -25V-5', stroke: '#2e2a25', 'stroke-width': 2.4, 'stroke-linecap': 'round' }),
    s('ellipse', { cx: -9, cy: -3.4, rx: 6.4, ry: 3.6, fill: '#3b3732' }), s('ellipse', { cx: 9, cy: -3.4, rx: 6.4, ry: 3.6, fill: '#3b3732' }),
    s('ellipse', { cx: 0, cy: -52, rx: 22, ry: 30, fill: '#cfc8ba', stroke: '#8c8476', 'stroke-width': 1.2 }),
    s('ellipse', { cx: -7, cy: -66, rx: 6, ry: 9, fill: 'rgba(255,255,255,.35)' }),
    L.sh, R.sh, eyes, hat, fly);
  body.setAttribute('transform', 'translate(0 0) scale(1 1)'); eyes.setAttribute('transform', 'translate(0 0)');
  const beanG = s('g', {}, body);
  const world = s('g');
  world.append(floor, wallBase, wall, mote, plant, beanG);
  const thirds = s('g', { stroke: 'rgba(40,36,30,.18)', 'stroke-width': '.3' }, s('path', { d: 'M53.3 0V90M106.7 0V90M0 30H160M0 60H160' }));
  const hud = s('text', { x: 4, y: 7, class: 'bs-hud' });
  const verdictBand = s('rect', { x: 0, y: 80, width: 160, height: 10, fill: 'rgba(20,18,15,.72)' });
  const verdictTx = s('text', { x: 4, y: 86.6, class: 'bs-band' });
  const gold = s('text', { x: 156, y: 7, class: 'bs-gold', 'text-anchor': 'end' });
  frame.append(s('rect', { width: 160, height: 90, fill: '#d6d1c6' }), world, thirds, hud, gold, verdictBand, verdictTx);

  // ---- the floor plan ----
  const plan = s('svg', { viewBox: '0 0 160 44', class: 'bs-plan', role: 'img', 'aria-label': 'Floor plan: camera distance to the bean, log scale' });
  const wedge = s('path', { fill: 'rgba(198,255,61,.12)', stroke: 'rgba(198,255,61,.6)', 'stroke-width': '.5' });
  const cam = s('g', {}, s('rect', { x: -5, y: -3.5, width: 7, height: 7, rx: 1, fill: '#c6ff3d' }), s('path', { d: 'M2 -2.5L5 -4V4L2 2.5Z', fill: '#c6ff3d' }));
  const dist = s('text', { x: 5, y: 7, class: 'bs-plan-tx' });
  const ticks = s('g', { class: 'bs-ticks' });
  [0.5, 1, 2, 5, 10, 20, 50].forEach(m => { const x = planX(m); ticks.append(s('line', { x1: x, y1: 30, x2: x, y2: 33, stroke: 'rgba(255,255,255,.35)', 'stroke-width': '.4' }), s('text', { x, y: 37.5, 'text-anchor': 'middle' }, document.createTextNode(m + ' m'))); });
  plan.append(s('line', { x1: 4, y1: 22, x2: 156, y2: 22, stroke: 'rgba(255,255,255,.12)', 'stroke-dasharray': '1 2', 'stroke-width': '.5' }), ticks, wedge, cam, s('ellipse', { cx: 150, cy: 22, rx: 3, ry: 4, fill: '#cfc8ba' }), dist);
  function planX(m) { return 150 - 6 - 132 * Math.log(m / .25) / Math.log(120 / .25); }

  // ---- controls ----
  const chipRow = (label, items, cls) => el('div', { class: 'bs-row' }, el('span', { class: 'bs-l', text: label }), el('div', { class: 'sc-chips ' + cls, role: 'group', 'aria-label': label }, ...items));
  const sizeBtns = SIZES.map(([k, name]) => el('button', { type: 'button', 'aria-pressed': 'false', title: name, 'aria-label': name, text: k }));
  const lensBtns = LENSES.map(f => el('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': `${f} millimetre lens`, text: String(f) }));
  const err = el('input', { type: 'range', min: '-25', max: '25', value: '0', step: '1', 'aria-label': 'Operator error: tilt the frame up or down' });
  const gestBtns = Object.keys(GESTURES).map(g => el('button', { type: 'button', class: 'bs-g', text: g }));
  const goldBtn = el('button', { type: 'button', class: 'tbtn hot', text: 'Add gold dust' });
  const critic = el('p', { class: 'sc-critic bs-critic', 'aria-live': 'polite' });
  const goldNote = el('p', { class: 'bs-goldnote', 'aria-live': 'polite' });
  node.append(
    el('div', { class: 'bs-grid' },
      el('div', { class: 'bs-view' }, frame, plan),
      el('div', { class: 'bs-ctl' },
        chipRow('Shot size', sizeBtns, 'bs-sizes'), chipRow('Lens mm', lensBtns, 'bs-lens'),
        el('label', { class: 'bs-row bs-err' }, el('span', { class: 'bs-l', text: 'Operator error' }), err),
        el('div', { class: 'bs-row' }, el('span', { class: 'bs-l', text: 'Gestures' }), el('div', { class: 'bs-gests' }, ...gestBtns)),
        el('div', { class: 'bs-row' }, goldBtn), critic, goldNote)));

  // ---- the camera ----
  let size = 3, lens = 3; const cur = { c: 80, top: 0, d: 0, e: 0 };
  const target = () => {
    const [, , c, mode] = SIZES[size], f = LENSES[lens];
    const top = mode === 'eye' ? EYE + c / 3 : mode === 'head' ? HAT + c * .08 : c * .75;
    return { c, top: top + (+err.value / 100) * c, d: c * f / GATE_V, f };
  };
  function apply() {
    const { c, top, d } = cur, k = 90 / c, Hc = top - c / 2; // level camera aimed at the frame's centre height
    const dm = d / 100;
    const at = (x, Y, z) => { const sc = k * dm / (dm + z); return [80 + x * sc, 45 - (Y - Hc) * sc, sc]; };
    const [bx, by, bs] = at(0, 0, 0); beanG.setAttribute('transform', `translate(${bx.toFixed(2)} ${by.toFixed(2)}) scale(${bs.toFixed(4)})`);
    const [wx, wy, ws] = at(-30, 0, 3); wall.setAttribute('transform', `translate(${wx.toFixed(2)} ${wy.toFixed(2)}) scale(${ws.toFixed(4)})`);
    const [px, py, ps] = at(95, 0, 1.4); plant.setAttribute('transform', `translate(${px.toFixed(2)} ${py.toFixed(2)}) scale(${ps.toFixed(4)})`);
    const yWall = at(0, 0, 3)[1], yNear = at(0, 0, -Math.min(dm * .9, 1))[1];
    floor.setAttribute('d', `M0 ${yWall.toFixed(2)}H160V${Math.max(90, yNear).toFixed(2)}H0Z`);
    wallBase.setAttribute('x1', 0); wallBase.setAttribute('x2', 160); wallBase.setAttribute('y1', yWall.toFixed(2)); wallBase.setAttribute('y2', yWall.toFixed(2));
    const [mx, my] = at(-20 + cur.e * 40, 150 - cur.e * 60, 2); mote.setAttribute('cx', mx.toFixed(2)); mote.setAttribute('cy', my.toFixed(2));
    // plan
    const x = planX(Math.max(.25, dm)), hf = Math.atan(18 / LENSES[lens]);
    cam.setAttribute('transform', `translate(${x.toFixed(2)} 22)`);
    const r = 200; wedge.setAttribute('d', `M${x + 3} 22L${x + 3 + r * Math.cos(hf)} ${22 - r * Math.sin(hf)}L${x + 3 + r * Math.cos(hf)} ${22 + r * Math.sin(hf)}Z`);
    dist.textContent = `camera ${dm < 10 ? dm.toFixed(2) : dm.toFixed(1)} m from the bean`;
  }
  function judge() {
    const t = target(), [k, name, , mode] = SIZES[size];
    const top = t.top, bottom = t.top - t.c;
    const head = (top - HAT) / t.c, eyeAt = (top - EYE) / t.c;
    const fails = [];
    if (mode === 'head') { if (top < HAT) fails.push('The hat is cut off: from a medium shot out, the whole character stays in frame.'); else if (head < .025) fails.push('Headroom too tight: the hat is touching the frame line.'); else if (head > .24) fails.push(`Too much headroom (${Math.round(head * 100)} %): the bean sinks in the frame.`); }
    if (mode === 'eye' && Math.abs(eyeAt - 1 / 3) > .08) fails.push(`Eye line at ${Math.round(eyeAt * 100)} % from the top, off the upper third.`);
    if (bottom > 0) { const j = JOINTS.find(([h]) => Math.abs(bottom - h) < 4); if (j) fails.push(`The frame cuts at the ${j[1]}: never crop on a joint.`); }
    if (mode === 'floor' && bottom > 0) fails.push('The feet are out of a wide shot: where is the bean standing?');
    const fv = 2 * Math.atan(GATE_V / 2 / t.f) * 180 / Math.PI;
    hud.textContent = `SH 01 · ${k} · ${t.f}mm · FOV ${fv.toFixed(1)}° v · d ${(t.d / 100).toFixed(2)} m`;
    if (fails.length) { critic.innerHTML = '<b>Frame critic: FAIL.</b> '; critic.append(fails[0]); verdictTx.textContent = 'CRITIC · FAIL · ' + fails[0].split(':')[0].toUpperCase(); critic.classList.add('bad'); }
    else {
      critic.innerHTML = '<b>Frame critic: PASS.</b> '; critic.append(`${name[0].toUpperCase() + name.slice(1)} on ${t.f} mm: ${(t.c / 100).toFixed(2)} m of height fills the frame, so the camera stands ${(t.d / 100).toFixed(2)} m away.${mode === 'eye' ? ' Eyes on the upper third.' : mode === 'head' ? ` Headroom ${Math.round(head * 100)} %.` : ''}`);
      verdictTx.textContent = 'CRITIC · PASS'; critic.classList.remove('bad');
    }
  }
  let tw = null;
  function move() {
    sizeBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === size)));
    lensBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === lens)));
    const t = target(); judge();
    tw?.kill();
    // the camera walks to its mark: distance and framing travel together, so a lens change is a dolly zoom
    if (anim && cur.d) tw = gsap.to(cur, { c: t.c, top: t.top, d: t.d, duration: .9, ease: 'power3.inOut', onUpdate: apply });
    else { Object.assign(cur, { c: t.c, top: t.top, d: t.d }); apply(); }
  }
  sizeBtns.forEach((b, i) => b.addEventListener('click', () => { size = i; move(); }));
  lensBtns.forEach((b, i) => b.addEventListener('click', () => { lens = i; move(); }));
  err.addEventListener('input', move);

  // ---- gestures ----
  const pose = { a: REST.slice(), hat: 0 };
  const setPose = () => {
    const [ls, le, rs, re] = pose.a;
    L.upper.setAttribute('transform', `rotate(${ls.toFixed(1)})`); L.fore.setAttribute('transform', `translate(0 14) rotate(${le.toFixed(1)})`);
    R.upper.setAttribute('transform', `rotate(${rs.toFixed(1)})`); R.fore.setAttribute('transform', `translate(0 14) rotate(${re.toFixed(1)})`);
    hat.setAttribute('transform', `translate(${(pose.hat * 4).toFixed(2)} ${(-pose.hat * 9).toFixed(2)}) rotate(${(-pose.hat * 14).toFixed(1)} 0 -84)`);
  };
  let gtl = null;
  function gesture(name) {
    gtl?.kill();
    const seq = GESTURES[name];
    if (!anim) { const k = seq[Math.max(0, seq.length - 2)]; pose.a = k[0].slice(); pose.hat = k[2] || 0; setPose(); setTimeout(() => { pose.a = REST.slice(); pose.hat = 0; setPose(); }, 900); return; }
    gtl = gsap.timeline();
    seq.forEach(([to, dur, hatUp]) => {
      const o = { k: 0 }; let from;
      const snap = () => { from = { a: pose.a.slice(), hat: pose.hat }; };
      gtl.to(o, { k: 1, duration: dur, ease: 'sine.inOut', onStart: snap, onUpdate: () => {
        if (!from) snap();
        pose.a = from.a.map((v, i) => v + (to[i] - v) * o.k); if (hatUp !== undefined) pose.hat = from.hat + (hatUp - from.hat) * o.k; setPose();
      } });
    });
    gtl.fromTo(body, { attr: { transform: 'translate(0 0) scale(1 1)' } }, { attr: { transform: 'translate(0 1.5) scale(1.03 0.97)' }, duration: .12, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0);
  }
  gestBtns.forEach(b => b.addEventListener('click', () => gesture(b.textContent)));

  // ---- gold dust ----
  let gi = 0;
  goldBtn.addEventListener('click', () => {
    const [kind, touch, why] = GOLD[gi++ % GOLD.length];
    goldNote.replaceChildren(el('b', { text: 'Gold dust · invented: ' }), touch + ' ', el('em', { text: 'Why: ' + why }));
    gold.textContent = 'GOLD DUST';
    if (!anim) return;
    if (kind === 'fly') gsap.timeline().set(fly, { attr: { transform: 'translate(-40 -150)' }, opacity: 1 })
      .to(fly, { attr: { transform: 'translate(-12 -124)' }, duration: .5, ease: 'sine.inOut' }).to(fly, { attr: { transform: 'translate(10 -140)' }, duration: .45, ease: 'sine.inOut' })
      .to(fly, { attr: { transform: 'translate(14 -86)' }, duration: .5, ease: 'power2.out' }).to(fly, { opacity: 0, duration: .3, delay: 1.6 });
    if (kind === 'look') gsap.timeline().to(eyes, { attr: { transform: 'translate(-2.6 1.5)' }, duration: .18 }).to(eyes, { attr: { transform: 'translate(0 0)' }, duration: .25, delay: .8 });
    if (kind === 'bob') { const o = { h: 0 }; gsap.timeline().to(o, { h: .9, duration: .16, ease: 'power2.out', onUpdate: () => { pose.hat = o.h; setPose(); } }).to(o, { h: 0, duration: .5, ease: 'bounce.out', delay: .12, onUpdate: () => { pose.hat = o.h; setPose(); } }); gsap.fromTo(body, { attr: { transform: 'translate(0 0) scale(1 1)' } }, { attr: { transform: 'translate(0 -4) scale(1 1)' }, yoyo: true, repeat: 1, duration: .16 }); }
    if (kind === 'mote') { gsap.set(mote, { attr: { opacity: .9 } }); const o = { e: 0 }; gsap.to(o, { e: 1, duration: 3.4, ease: 'sine.inOut', onUpdate: () => { cur.e = o.e; apply(); }, onComplete: () => gsap.to(mote, { attr: { opacity: 0 }, duration: .4 }) }); }
    if (kind === 'hold') { gold.textContent = 'HOLD · 12 FRAMES'; gsap.fromTo(frame, { opacity: 1 }, { opacity: .82, duration: .25, yoyo: true, repeat: 1 }); }
  });

  setPose(); move();
}
