// The surprise layer (v3). Loaded on an idle moment after the extras, only on tiers 2 and 3 and only
// without reduced motion; it steps aside at once if the governor drops the tier. Every part is
// decoration over a page that is already complete, so each one simply does not happen when its
// conditions are missing. Built on animation principles, not effects for their own sake:
//  a · smear frames: a fast fling smears the chapter titles into stacked multiple images (Spider-Verse
//      style), and they snap back with an overshoot when the fling ends
//  b · on twos: `twos` steps GSAP (titles, reveals, scrubs) and the bean at 12 drawings a second
//      while the sky keeps the screen's full rate: a mixed frame rate, like a drawn film over a plate
//  c · Ben-Day plates: a halftone portrait in TX-09 printed as three CMY plates that slip out of
//      register toward the pointer (or the phone's tilt) and settle back on springs
//  d · film transitions: a luma-matte wipe keyed from the next chapter's own picture as you cross into
//      it, and a two-frame film burn on hard cuts (jumps, cut, links)
//  e · the bean: anticipation, squash and stretch, overlapping action on a new antenna, follow-through,
//      eyes that follow the pointer, and a hop away from fast clicks
//  f · a human drawn at TX-08 becomes particles and takes the alien's place in the swarm
//  g · time: the night shift after midnight in Uturu (WAT), snow in the swarm on 24–26 December (your
//      calendar), a card in the credits on 10 September. ?wonder=night,snow,birthday forces them.
//  h · the director's slate: hold the empty sky for three seconds; every running GSAP animation on one
//      NLE-style timeline, and the scrubber scrubs the whole page
import { $, $$, state, root, on, emit, toast, secret, onScroll, scrollState, lagosNow, vibrate } from './core.js';

const force = new Set((new URLSearchParams(location.search).get('wonder') || '').split(',').filter(Boolean));
const parts = []; let alive = true, twosOn = false;

export default function wonder({ V } = {}) {
  if (state.tier < 2 || state.reducedMotion || !window.gsap) return;
  const gsap = window.gsap; window.__wonder = true;
  for (const p of [smear, bean, plates, wipes, human, time, slate]) { try { const d = p(gsap, V); if (d) parts.push(d); } catch (e) { console.warn('wonder:', p.name, e); } }
  on('tier', t => { if (t < 2) dispose(); });
  on('motion', () => { if (state.reducedMotion) dispose(); });
}
function dispose() {
  if (!alive) return; alive = false;
  if (twosOn) toggleTwos(false);
  parts.forEach(d => { try { d(); } catch { /* already gone */ } });
  root.classList.remove('night-shift');
}

/* ---------------- b · on twos ---------------- */
export function toggleTwos(want = !twosOn) {
  const gsap = window.gsap; if (!gsap) return;
  twosOn = want && alive && state.tier >= 2;
  gsap.ticker.fps(twosOn ? 12 : 240); // GSAP's own default cap is 240
  root.classList.toggle('twos', twosOn);
  toast(twosOn ? 'On twos: titles, reveals and the bean draw 12 times a second. The sky stays on ones. Type "twos" again to go back.' : 'Back on ones.', 3200);
}

/* ---------------- a · smear frames ---------------- */
function smear(gsap) {
  const titles = $$('.ch-title, .contact-h, .hero-title, .obs-h');
  const seen = new Set();
  const io = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? seen.add(e.target) : (seen.delete(e.target), e.target.classList.remove('smearing')))));
  titles.forEach(t => io.observe(t));
  const k = { v: 0 }; let back = null, quiet = 0;
  const write = () => {
    const v = k.v, a = Math.min(1, Math.abs(v) / 30);
    for (const t of seen) {
      t.style.setProperty('--sm', v.toFixed(1) + 'px');
      t.style.setProperty('--sma', a.toFixed(3));
      t.classList.toggle('smearing', a > .02);
    }
  };
  const off = onScroll(() => {
    if (!seen.size) return;
    const v = scrollState.vel; // px per ms; a fling on a phone runs 3–8
    if (Math.abs(v) < 1.6) return;
    back?.kill(); back = null;
    // the smear trails behind the motion, up to 70px of stacked images
    k.v = Math.max(-70, Math.min(70, -v * 11)); write();
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      // the snap back: past rest and back (overshoot), like a drawn smear resolving into the pose
      back = gsap.to(k, { v: 0, duration: .55, ease: 'elastic.out(1.1, .38)', onUpdate: write, onComplete: () => { seen.forEach(t => t.classList.remove('smearing')); } });
    }, force.has('slow') ? 2500 : 90); // ?wonder=slow holds effects long enough to photograph
  });
  return () => { off(); io.disconnect(); back?.kill(); titles.forEach(t => t.classList.remove('smearing')); };
}

/* ---------------- e · the bean, with the twelve principles in mind ---------------- */
function bean() {
  // the bean arrives with the extras; if it is not on the page yet, wait for it a little
  if (!$('.bean svg')) {
    let stop = null, tries = 0;
    const iv = setInterval(() => { if ($('.bean svg')) { clearInterval(iv); if (alive) stop = rigBean(); } else if (++tries > 40) clearInterval(iv); }, 500);
    return () => { clearInterval(iv); stop?.(); };
  }
  return rigBean();
}
function rigBean() {
  const b = $('.bean'), svg = b?.querySelector('svg'); if (!svg) return null;
  // a rig inside the SVG (the outer element is still moved by extras.js, one transform per scroll)
  const NS = 'http://www.w3.org/2000/svg';
  const rig = document.createElementNS(NS, 'g'); rig.setAttribute('class', 'bn-rig');
  while (svg.firstChild) rig.append(svg.firstChild);
  svg.append(rig);
  const ant = document.createElementNS(NS, 'g'); ant.setAttribute('class', 'bn-ant');
  ant.innerHTML = '<path d="M12 2.2 Q12.6 -2 12 -5.6" fill="none" stroke="#8d6a48" stroke-width="1.3" stroke-linecap="round"/><circle cx="12" cy="-6.4" r="1.7" fill="#c6ff3d"/>';
  rig.querySelector('.bn-body')?.prepend(ant);
  const eyes = rig.querySelector('.bn-eyes');
  // springs: squash (1 = rest), lean (deg), antenna (deg), hop (px), eyes (svg units)
  const S = { s: 1, sv: 0, l: 0, lv: 0, a: 0, av: 0, x: 0, xv: 0, ex: 0, ey: 0 };
  let tx = 0, ty = 0, moving = false, lastVel = 0, raf = 0, last = 0, acc = 0, pointer = null, lastDown = 0;
  const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
  const spring = (pos, vel, target, k, d, dt) => { const f = -k * (S[pos] - target) - d * S[vel]; S[vel] += f * dt; S[pos] += S[vel] * dt; };
  function tick(now) {
    raf = 0; if (!alive) return;
    const dt = Math.min(.05, last ? (now - last) / 1000 : 1 / 60); last = now;
    const v = Math.abs(scrollState.vel) > .02 && now - scrollState.at < 120 ? scrollState.vel : 0;
    // anticipation: a crouch the moment a walk begins; landing: a squash when it ends
    if (!moving && v) { moving = true; S.s = .82; S.sv = 0; }
    if (moving && !v) { moving = false; S.s = .86; S.sv = 0; }
    const lean = Math.max(-16, Math.min(16, v * 9)); // forward in the direction of travel
    spring('s', 'sv', 1, 380, 9, dt);           // squash and stretch, volume kept by the inverse x scale
    spring('l', 'lv', lean, 120, 7, dt);         // follow-through: overshoots past upright when it stops
    spring('a', 'av', -S.l * 1.8 - S.lv * .06, 60, 3.2, dt); // the antenna lags the body: overlapping action
    spring('x', 'xv', 0, 90, 9, dt);
    if (pointer) {
      const r = b.getBoundingClientRect(), dx = pointer[0] - (r.left + r.width / 2), dy = pointer[1] - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1;
      tx = dx / d * 1.3; ty = dy / d * 1.1;
    }
    S.ex += (tx - S.ex) * .25; S.ey += (ty - S.ey) * .25;
    acc += dt;
    const draw = !twosOn || acc >= 1 / 12; // on twos the rig holds each drawing for two frames
    if (draw) {
      acc = 0;
      const sy = S.s, sx = 1 / Math.sqrt(Math.max(.5, sy));
      rig.setAttribute('transform', `translate(${(12 + S.x).toFixed(2)} 30) rotate(${S.l.toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-12 -30)`);
      ant.setAttribute('transform', `rotate(${S.a.toFixed(2)} 12 2.2)`);
      if (eyes && !b.classList.contains('sleep')) eyes.setAttribute('transform', `translate(${S.ex.toFixed(2)} ${S.ey.toFixed(2)})`);
    }
    const rest = !moving && Math.abs(S.s - 1) < .002 && Math.abs(S.sv) < .01 && Math.abs(S.l) < .05 && Math.abs(S.lv) < .05 && Math.abs(S.a) < .05 && Math.abs(S.av) < .05 && Math.abs(S.x) < .05 && Math.abs(S.ex - tx) < .01 && Math.abs(S.ey - ty) < .01;
    if (!rest) raf = requestAnimationFrame(tick);
  }
  const offS = onScroll(kick);
  let pm = 0;
  const move = e => { pointer = [e.clientX, e.clientY]; if (!pm) pm = requestAnimationFrame(() => { pm = 0; kick(); }); };
  const down = e => {
    const r = b.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    const fast = performance.now() - lastDown < 380; lastDown = performance.now();
    if (d < 34 || (fast && d < 90)) {
      // a dodge: anticipation (crouch), the hop sideways, a squash on landing via the spring
      S.s = .78; S.x = e.clientX > r.left + r.width / 2 ? -14 : 14; S.xv = 0; S.av += 260; kick();
    }
  };
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerdown', down, { passive: true });
  kick();
  return () => { offS(); removeEventListener('pointermove', move); removeEventListener('pointerdown', down); cancelAnimationFrame(raf); rig.removeAttribute('transform'); ant.remove(); eyes?.removeAttribute('transform'); };
}

/* ---------------- c · Ben-Day plates ---------------- */
function plates() {
  const host = $('#contact'); if (!host) return null;
  const fig = document.createElement('figure');
  fig.className = 'plates'; fig.setAttribute('aria-hidden', 'true');
  const cap = document.createElement('figcaption'); cap.textContent = 'Plates C · M · Y, printed out of register';
  const box = document.createElement('div'); box.className = 'plates-box';
  fig.append(cap, box);
  const im = new Image(); im.decoding = 'async'; im.src = 'media/david-halftone.png';
  const cols = [['#00b8e6', -1, 0], ['#ff2e93', 1, .25], ['#ffe14a', .2, -1]];
  const cvs = cols.map(() => document.createElement('canvas'));
  let raf = 0, tgt = [0, 0];
  const P = cols.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
  im.onload = () => {
    const w = innerWidth < 700 ? 170 : 190, h = Math.round(w * im.naturalHeight / im.naturalWidth);
    cvs.forEach((c, i) => {
      c.width = w * 2; c.height = h * 2; const g = c.getContext('2d');
      g.drawImage(im, 0, 0, c.width, c.height);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = cols[i][0]; g.fillRect(0, 0, c.width, c.height);
      c.style.width = w + 'px'; c.style.height = h + 'px'; box.append(c);
    });
    box.style.width = w + 'px'; box.style.height = h + 'px';
    host.prepend(fig);
    requestAnimationFrame(() => fig.classList.add('in'));
    kick();
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
  function step() {
    raf = 0; if (!alive) return;
    let busy = false;
    P.forEach((p, i) => {
      const [, kx, ky] = cols[i];
      const gx = tgt[0] * kx, gy = tgt[1] * (ky || kx * .4);
      // a soft spring with a little wobble: plates slide, overshoot, and settle
      p.vx += ((gx - p.x) * 140 - p.vx * 11) / 60; p.vy += ((gy - p.y) * 140 - p.vy * 11) / 60;
      p.x += p.vx / 60; p.y += p.vy / 60;
      if (Math.abs(gx - p.x) + Math.abs(gy - p.y) + Math.abs(p.vx) + Math.abs(p.vy) > .02) busy = true;
      const c = cvs[i]; if (c) c.style.transform = `translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,0)`;
    });
    if (busy) raf = requestAnimationFrame(step);
  }
  let near = false;
  const io = new IntersectionObserver(es => { near = es[0].isIntersecting; }, { rootMargin: '200px' }); io.observe(host);
  const move = e => {
    if (!near || !box.isConnected) return;
    const r = box.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy), m = Math.min(9, d / 40); // the closer the pointer, the less it slips
    tgt = d ? [dx / d * m, dy / d * m] : [0, 0]; kick();
  };
  const leave = () => { tgt = [0, 0]; kick(); };
  const tilt = e => { if (!near || e.gamma == null) return; tgt = [Math.max(-9, Math.min(9, e.gamma / 4)), Math.max(-9, Math.min(9, (e.beta - 40) / 5))]; kick(); };
  addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerleave', leave);
  addEventListener('deviceorientation', tilt, { passive: true });
  return () => { removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); removeEventListener('deviceorientation', tilt); io.disconnect(); cancelAnimationFrame(raf); fig.remove(); };
}

/* ---------------- d · luma-matte wipes and film burn ---------------- */
function wipes(gsap) {
  // A small 2D canvas (about 160 px wide) stretched over the screen: the matte is the next chapter's
  // own picture, its luminance deciding which pixels the wipe crosses first. Each frame only rewrites
  // alpha in a 160×90 buffer, so the pass costs next to nothing; the CSS upscale softens its edge.
  const cv = document.createElement('canvas'); cv.className = 'wipe'; cv.setAttribute('aria-hidden', 'true');
  const burn = document.createElement('div'); burn.className = 'burn'; burn.setAttribute('aria-hidden', 'true');
  document.body.append(cv, burn);
  const MW = 160; let MH = 90; const g = cv.getContext('2d', { willReadFrequently: true });
  const mattes = new WeakMap(); let busy = false;
  const fit = () => { MH = Math.max(40, Math.round(MW * innerHeight / innerWidth)); cv.width = MW; cv.height = MH; };
  fit(); addEventListener('resize', fit, { passive: true });
  function matteFor(ch) {
    if (mattes.has(ch)) return mattes.get(ch);
    const t = document.createElement('canvas'); t.width = MW; t.height = MH; const c = t.getContext('2d');
    const img = [...ch.querySelectorAll('img')].find(i => i.complete && i.naturalWidth > 40);
    if (img) {
      const s = Math.max(MW / img.naturalWidth, MH / img.naturalHeight);
      c.drawImage(img, (MW - img.naturalWidth * s) / 2, (MH - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
    } else {
      // no picture (law, contact): the chapter's word is the matte
      c.fillStyle = '#000'; c.fillRect(0, 0, MW, MH); c.fillStyle = '#fff'; c.font = `800 ${MH * .7}px Unbounded, system-ui, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch.dataset.word || '·', MW / 2, MH / 2);
      c.filter = 'blur(3px)'; c.drawImage(t, 0, 0); c.filter = 'none';
    }
    const d = c.getImageData(0, 0, MW, MH).data, L = new Float32Array(MW * MH);
    for (let i = 0; i < L.length; i++) L[i] = (d[i * 4] * .2126 + d[i * 4 + 1] * .7152 + d[i * 4 + 2] * .0722) / 255;
    if (img) mattes.set(ch, L);
    return L;
  }
  function wipe(ch) {
    if (busy || !alive) return; busy = true;
    const L = matteFor(ch), out = g.createImageData(MW, MH), o = out.data;
    for (let i = 0; i < L.length; i++) { o[i * 4] = 4; o[i * 4 + 1] = 5; o[i * 4 + 2] = 10; }
    cv.classList.add('on');
    const k = { p: 0 };
    gsap.to(k, { p: 1, duration: force.has('slow') ? 3 : .75, ease: 'power2.inOut', onUpdate() {
      // a band of darkness travels through the matte from its brightest pixels to its darkest
      const th = 1.15 - k.p * 1.3;
      for (let i = 0; i < L.length; i++) { const x = (L[i] - th) / .22; o[i * 4 + 3] = x > 0 && x < 1 ? (1 - Math.abs(x * 2 - 1)) * 235 : 0; }
      g.putImageData(out, 0, 0);
    }, onComplete() { cv.classList.remove('on'); g.clearRect(0, 0, MW, MH); busy = false; } });
  }
  // cross into a chapter (downwards, at reading speed or faster) → a wipe keyed from that chapter
  const done = new WeakSet();
  const io = new IntersectionObserver(es => es.forEach(e => {
    const ch = e.target;
    if (!e.isIntersecting || done.has(ch) || scrollState.vel <= .25) return;
    done.add(ch); wipe(ch);
  }), { rootMargin: '0px 0px -40% 0px' });
  $$('main > .chapter').forEach(c => io.observe(c));
  // hard cuts: a jump, the cut spell, a chapter link → two frames of film burn (1/12 s at 24 fps)
  const flash = () => { if (!alive) return; burn.classList.remove('on'); void burn.offsetWidth; burn.classList.add('on'); setTimeout(() => burn.classList.remove('on'), 84); };
  const hc = () => { if (/^#(film|arena|exact|uturu|hive|galaxy|law|human|contact|credits|top)$/.test(location.hash)) flash(); };
  addEventListener('hashchange', hc);
  let lastY = scrollY;
  const offS = onScroll(y => { if (Math.abs(y - lastY) > innerHeight * 1.6) flash(); lastY = y; }); // a jump, not a scroll
  return () => { io.disconnect(); removeEventListener('hashchange', hc); offS(); cv.remove(); burn.remove(); };
}

/* ---------------- f · the drawn human joins the swarm ---------------- */
function human(gsap, V) {
  if (!V?.ok || !V.loadImage) return null;
  let n = 0;
  on('drawn', async ({ src }) => {
    if (!alive) return;
    const name = `human${++n}`;
    const im = await V.loadImage(name, src); if (!im) return;
    V.human = name;
    emit('reshow');
    toast('Your human just joined the swarm in the sky. It replaces my face there until you leave.', 3800);
  });
  return () => { if (V) V.human = null; };
}

/* ---------------- g · time surprises ---------------- */
function time(gsap, V) {
  const L = lagosNow(), d = new Date(), m = d.getMonth() + 1, day = d.getDate();
  const offs = [];
  if (force.has('night') || L.h < 5) {
    root.classList.add('night-shift');
    const b = $('.bean'); b?.classList.add('night');
    toast(`Night shift: it is ${L.text} in Uturu. The bean has clocked out.`, 3600);
    offs.push(() => { root.classList.remove('night-shift'); b?.classList.remove('night'); });
  }
  if ((force.has('snow') || (m === 12 && day >= 24 && day <= 26)) && V?.ok && V.P) {
    // snow only while the swarm is loose dust between chapters, never over a word or a face
    let tw = null, iv = setInterval(() => {
      const want = V.current === 'dust' || V.current === 'ring' ? 1 : 0;
      if ((V.P.snow > .5) !== !!want && !tw?.isActive()) tw = gsap.to(V.P, { snow: want, duration: 1.4, ease: 'sine.inOut', onUpdate: () => V.kick?.() });
    }, 500);
    if (force.has('snow')) V.P.snow = 1;
    offs.push(() => { clearInterval(iv); tw?.kill(); V.P.snow = 0; });
  }
  if (force.has('birthday') || (m === 9 && day === 10)) {
    const dl = $('#roll .roll-list dl');
    if (dl) {
      const card = document.createElement('div'); card.className = 'bday';
      card.innerHTML = '<dt>Today</dt><dd>Happy birthday, David.<small>10 September · the alien turns a year older on Earth. On Uranus, a year is 84 of these.</small></dd>';
      dl.prepend(card); offs.push(() => card.remove());
    }
  }
  return () => offs.forEach(f => f());
}

/* ---------------- h · the director's slate ---------------- */
function slate(gsap) {
  const SKIP = 'a,button,input,select,textarea,label,.ex,.scan-card,.mini,.term,.tldr-card,.also,.laws,.hive-stage,.galaxy-stage,.draw-stage,.bench,.mission,.obs,.roll,.ends,.channel,.plates,.nle,h1,h2,h3,p,li';
  let t = 0, ring = null, sx = 0, sy = 0, sy0 = 0, panel = null, root0 = null;
  const cancel = () => { clearTimeout(t); t = 0; ring?.remove(); ring = null; };
  const down = e => {
    if (panel || e.button > 0 || e.target.closest(SKIP)) return;
    sx = e.clientX; sy = e.clientY; sy0 = scrollY;
    ring = document.createElement('div'); ring.className = 'hold-ring'; ring.style.left = sx + 'px'; ring.style.top = sy + 'px'; ring.setAttribute('aria-hidden', 'true');
    document.body.append(ring); requestAnimationFrame(() => ring?.classList.add('go'));
    t = setTimeout(() => { cancel(); open(); }, 3000);
  };
  const move = e => { if (t && Math.hypot(e.clientX - sx, e.clientY - sy) > 12) cancel(); };
  addEventListener('pointerdown', down, { passive: true });
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerup', cancel, { passive: true });
  addEventListener('pointercancel', cancel, { passive: true });
  const offS = onScroll(y => { if (t && Math.abs(y - sy0) > 80) cancel(); }); // a real scroll, not a layout nudge
  function open() {
    secret('slate'); vibrate(30); emit('sfx', { k: 'slate' });
    // every animation alive on the page, gathered into one timeline the scrubber can drive
    root0 = gsap.exportRoot({}, false); root0.pause();
    const kids = root0.getChildren(false, true, true).filter(c => c.duration() > 0);
    const span = Math.min(30, Math.max(4, ...kids.map(c => c.startTime() + Math.min(c.totalDuration(), 12))));
    const now0 = Math.min(span, root0.time());
    panel = document.createElement('div'); panel.className = 'nle'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', "Director's slate: every animation on this page on one timeline");
    const tracks = kids.slice(0, 40).map((c, i) => {
      const s = c.startTime(), d = Math.min(c.totalDuration(), span - s);
      const tg = c.targets?.()[0] || c.getChildren?.(true, true, false)[0]?.targets?.()[0]; const label = c.data?.name || (tg?.id ? '#' + tg.id : tg?.className && typeof tg.className === 'string' ? '.' + tg.className.split(' ')[0] : tg?.nodeType ? tg.nodeName.toLowerCase() : c.getChildren ? 'timeline' : 'object');
      return `<li style="--s:${(s / span * 100).toFixed(2)}%;--d:${Math.max(.6, d / span * 100).toFixed(2)}%" title="${label.replace(/"/g, '')} · ${s.toFixed(2)}s → ${(s + c.totalDuration()).toFixed(2)}s"><b>${label.replace(/</g, '')}</b><i class="${c.getChildren ? 'tl' : ''}"></i></li>`;
    }).join('');
    panel.innerHTML = `<div class="nle-head"><span>DIRECTOR'S SLATE · ${kids.length} animation${kids.length === 1 ? '' : 's'} on the page</span><button type="button" class="tbtn">Close · resume</button></div>
      <div class="nle-ruler">${Array.from({ length: 7 }, (_, i) => `<span>${(span * i / 6).toFixed(1)}s</span>`).join('')}</div>
      <ol class="nle-tracks">${tracks || '<li class="none">Nothing is animating right now. Scroll a little, then hold again.</li>'}</ol>
      <input type="range" class="nle-scrub" min="0" max="${span}" step="0.01" value="${now0}" aria-label="Scrub every animation on the page">
      <p class="nle-tc">TC <b>00:00:00:00</b> · drag to scrub the whole page</p>`;
    document.body.append(panel);
    const scrub = panel.querySelector('.nle-scrub'), tc = panel.querySelector('.nle-tc b'), list = panel.querySelector('.nle-tracks');
    const tcode = s => { const f = Math.round(s * 24); return [Math.floor(f / 86400), Math.floor(f / 1440) % 60, Math.floor(f / 24) % 60, f % 24].map(v => String(v).padStart(2, '0')).join(':'); };
    const set = () => { const v = +scrub.value; root0.time(v, false); tc.textContent = tcode(v); list.style.setProperty('--ph', (v / span).toFixed(4)); };
    scrub.addEventListener('input', set); set();
    panel.querySelector('button').addEventListener('click', close);
    panel.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    scrub.focus({ preventScroll: true });
    toast("The director's slate. Everything that moves here is on that timeline.", 2600);
  }
  function close() {
    if (!panel) return; panel.remove(); panel = null;
    // hand the clips back to the page's own clock, then let scroll-driven scenes re-sync
    root0?.play(); root0 = null; window.ScrollTrigger?.update();
  }
  return () => { cancel(); close(); offS(); removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', cancel); removeEventListener('pointercancel', cancel); };
}
