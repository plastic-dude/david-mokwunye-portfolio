// Choreography. GSAP + ScrollTrigger drive every scene; the void (WebGL) is a performer too.
// Rules: transforms and opacity only on the hot path, scrubs smoothed, nothing hidden unless
// we are certain to reveal it, and tier 0 / reduced motion get a still, complete page.
import { $, $$, state, root, on, emit, store, toast, onScroll, leanReveals } from './core.js';

const GLYPHS = 'ΔΛΞΠΣΦΨΩЖЯΘБДЛЮϞ#%&@01';
let gsap, ST, Split, V;
// The debris ring rides with Uranus, which the sky shader lifts .42 screen-heights per screen scrolled
// (= .84 world units); tethered, the particles follow it exactly instead of being nudged per scroll event.
const ringTether = () => Math.min(2, scrollY / innerHeight) * .84;
// A fast jump fires several scenes' enter/leave in one tick; only the chapter that owns the swarm
// may send it back to dust (and the hero only when no chapter owns it).
let owner = null;
// Scrubs that relayout text every frame (font-weight sweeps, flying letters). If the frame governor
// steps a device down to lean mid-visit, they settle at their end state and stop listening.
const heavy = [];
function settleHeavy() { heavy.splice(0).forEach(t => { t.scrollTrigger?.kill(); t.progress(1); }); }

export function scramble(elm, text, { dur = .9, delay = 0 } = {}) {
  // lean: no per-frame text churn; the final text lands at once
  if (!gsap || state.tier <= 1) { elm.textContent = text; return; }
  const o = { p: 0 }; const n = text.length;
  return gsap.to(o, { p: 1, duration: dur, delay, ease: 'power2.out', onUpdate() {
    const k = Math.floor(o.p * n); let s = '';
    for (let i = 0; i < n; i++) s += i < k || text[i] === ' ' ? text[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
    elm.textContent = s;
  }, onComplete() { elm.textContent = text; } });
}

export function initMotion(voidApi) {
  gsap = window.gsap; ST = window.ScrollTrigger; Split = window.SplitText; V = voidApi;
  if (!gsap || !ST) { root.classList.remove('intro', 'intro-short'); return { intro: async () => {} }; }
  gsap.registerPlugin(ST); if (Split) gsap.registerPlugin(Split);
  gsap.defaults({ ease: 'expo.out', duration: 1 });
  ST.config({ ignoreMobileResize: true });
  const lean = state.tier <= 1;
  if (lean) ST.config({ limitCallbacks: true, ignoreMobileResize: true });
  if (state.tier >= 1) leanReveals(gsap, lean);

  const still = state.tier === 0;
  // Global scroll state feeds the void: Uranus drifts up, stars streak with velocity.
  // One rAF-throttled handler (core.onScroll), not a page-wide ScrollTrigger.
  if (V.ok) {
    onScroll((y, dy, dt) => {
      V.S.vel = Math.max(V.S.vel, Math.abs(dy / dt) * 1000 / 4000);
      V.kick?.();
    });
  }
  railAndNav();
  on('tier', t => { if (t <= 1) settleHeavy(); });
  if (!still) {
    chapters(); exhibits(); scan(); cursor(); magnets(); // heroScroll() starts once the hero has landed (heroIn)
    // split text only once the real fonts are in, so lines break where they will stay
    const fontsIn = document.fonts?.ready || Promise.resolve();
    Promise.race([fontsIn, new Promise(r => setTimeout(r, 2500))]).then(() => { headings(); law(); contact(); ST.refresh(); emit('split'); });
  }
  else { $$('.ex').forEach(e => e.classList.add('awake')); emit('split'); }
  return { intro };
}

/* ---------------- opening sequence ---------------- */
async function intro() {
  const full = root.classList.contains('intro'), short = root.classList.contains('intro-short');
  const boot = $('#boot');
  if (!full && !short) { heroIn(0); V.ok && state.tier >= 2 && (V.place('ring', { tether: ringTether }), gsap.to(V.P, { alpha: .55, duration: 1.6 })); return; }
  try { sessionStorage.setItem('mok:intro', '1'); } catch { /* private mode */ }
  const word = $('#boot-word'), pct = $('#boot-pct'), status = $('#boot-status');
  const tl = gsap.timeline({ defaults: { ease: 'expo.inOut' } });
  const done = () => { root.classList.remove('intro', 'intro-short'); boot.remove(); };
  $('#boot-skip').addEventListener('click', () => tl.progress(1));
  const skipKey = e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') tl.progress(1); };
  addEventListener('keydown', skipKey, { once: true });
  setTimeout(() => { if (document.contains(boot)) tl.progress(1); }, 9000); // failsafe

  const counter = { v: 0 };
  const setStatus = t => () => { status.textContent = t; };
  // lean and no-WebGL: no particles, so the face arrives as a pre-printed halftone (one small PNG,
  // fetched only on these paths) wiped in by a scan line; skipped if it is not here in time
  const face = (V.ok && state.tier <= 1) || !V.ok ? await halftoneFace(boot, full ? 900 : 0) : null;
  const F = face ? (full ? 1.25 : 0) : 0; // seconds the face holds the stage
  if (face) {
    word.textContent = '';
    tl.fromTo(face, { opacity: 0, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, clipPath: 'inset(0 0 0% 0)', duration: .8, ease: 'power2.out' }, .05)
      .call(setStatus('receiving signal'), null, .05)
      .to(face, { opacity: 0, scale: 1.04, duration: .35, ease: 'power2.in' }, F - .3);
  }
  if (V.ok && state.tier <= 1) {
    // lean: the sky opens, the name is set in type (two swaps, no per-frame counter), the veil fades
    boot.classList.add('nogl', 'lean');
    V.S.intro = 0; pct.textContent = full ? '000' : '100';
    tl.to('.boot-line', { scaleX: 1, duration: .7, ease: 'expo.out' }, 0)
      .call(() => { word.textContent = 'MOKDAVONY'; status.textContent = 'decoding true name'; }, null, F)
      .call(() => { word.textContent = 'DAVID'; pct.textContent = '100'; status.textContent = 'translating for humans'; }, null, F + (full ? 1.1 : .3))
      .to('.boot-top,.boot-bottom,.boot-skip,.boot-word', { opacity: 0, duration: .45, ease: 'power2.in' }, F + (full ? 1.9 : .7))
      .to('.boot-line', { opacity: 0, duration: .4 }, F + (full ? 1.9 : .7))
      .to(V.S, { intro: 1, duration: full ? 1.8 : 1.2, ease: 'expo.inOut' }, F + (full ? 1.7 : .5))
      .call(() => heroIn(0), null, F + (full ? 2.2 : .9)).call(done, null, F + (full ? 2.5 : 1.1));
    return tl;
  }
  if (V.ok) {
    boot.classList.add('gl');
    V.S.intro = 0;
    await V.loadImage('alien', 'media/david-alien.webp');
    await document.fonts?.load?.('800 100px Unbounded').catch(() => {});
    V.place('burst'); V.P.alpha = 0; V.P.spread = 1.4;
    // v4 arrival: the swarm prints the page (js/arrival.js). Needs every hero face loaded so the dots land
    // exactly where the type will; if anything is missing it falls back to the v3 opening below.
    let A = null;
    if (full && state.tier >= 2 && V.swarm) {
      await Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 1200))]);
      A = await import('./arrival.js').catch(() => null);
      if (A && !A.prepare(V)) A = null;
    }
    if (A) {
      tl.to('.boot-line', { scaleX: 1, duration: .9, ease: 'expo.out' }, 0)
        .to(counter, { v: 100, duration: 3.0, ease: 'power1.inOut', onUpdate: () => { pct.textContent = String(Math.round(counter.v)).padStart(3, '0'); } }, 0)
        .to(V.P, { alpha: 1, duration: 1.1, ease: 'power2.out' }, .1)
        .call(() => { V.morph('img:alien', { dur: 1.4, spread: 1.1 }); }, null, .15).call(setStatus('receiving signal'), null, .15)
        .call(() => { V.morph('txt:MOKDAVONY', { dur: 1.0, spread: .9 }); V.glitch(.6); }, null, 1.55).call(setStatus('decoding true name'), null, 1.55)
        .call(() => { V.morph('txt:DAVID', { dur: .8, spread: .7 }); V.glitch(1); }, null, 2.35).call(setStatus('translating for humans'), null, 2.35)
        .call(setStatus('printing the page'), null, 2.95)
        .to('.boot-top,.boot-bottom,.boot-skip', { opacity: 0, duration: .4, ease: 'power2.in' }, 3.0)
        .to('.boot-line', { scaleY: 400, opacity: 0, duration: .9, ease: 'expo.in' }, 2.95)
        .call(() => { boot.style.pointerEvents = 'none'; V.morph('page', { dur: 1.45, spread: 1.3, alpha: .95 }); V.glitch(.35); }, null, 3.05)
        .to(V.S, { intro: 1, duration: 2.0, ease: 'expo.inOut' }, 3.05)
        .call(() => heroPrint(A), null, 4.45)
        .call(done, null, 4.5)
        .call(() => { V.morph('ring', { dur: 2.0, spread: 2.2, alpha: .55, tether: ringTether }); }, null, 4.95);
      return tl;
    }
    if (full) {
      tl.to('.boot-line', { scaleX: 1, duration: .9, ease: 'expo.out' }, 0)
        .to(counter, { v: 100, duration: 3.9, ease: 'power1.inOut', onUpdate: () => { pct.textContent = String(Math.round(counter.v)).padStart(3, '0'); } }, 0)
        .to(V.P, { alpha: 1, duration: 1.2, ease: 'power2.out' }, .1)
        .call(() => { V.morph('img:alien', { dur: 1.7, spread: 1.1 }); }, null, .15).call(setStatus('receiving signal'), null, .15)
        .call(() => { V.morph('txt:MOKDAVONY', { dur: 1.3, spread: .9 }); V.glitch(.6); }, null, 1.95).call(setStatus('decoding true name'), null, 1.95)
        .call(() => { V.morph('txt:DAVID', { dur: 1.0, spread: .7 }); V.glitch(1); }, null, 3.05).call(setStatus('translating for humans'), null, 3.05)
        .to('.boot-top,.boot-bottom,.boot-skip', { opacity: 0, duration: .5, ease: 'power2.in' }, 3.95)
        .to('.boot-line', { scaleY: 400, opacity: 0, duration: 1, ease: 'expo.in' }, 3.9)
        .call(() => { V.morph('ring', { dur: 1.8, spread: 2.2, alpha: .55, tether: ringTether }); }, null, 4.05)
        .to(V.S, { intro: 1, duration: 2.2, ease: 'expo.inOut' }, 3.95)
        .call(() => heroIn(.0), null, 4.35)
        .call(done, null, 4.6);
    } else {
      tl.set('.boot-top,.boot-bottom', { opacity: 0 })
        .to(V.P, { alpha: 1, duration: .5 }, 0)
        .call(() => V.morph('txt:DAVID', { dur: .9 }), null, 0)
        .call(() => V.morph('ring', { dur: 1.4, spread: 2, alpha: .55, tether: ringTether }), null, .95)
        .to(V.S, { intro: 1, duration: 1.6 }, .7)
        .call(() => heroIn(0), null, 1.0).call(done, null, 1.2);
    }
  } else {
    // no WebGL: a type-only sequence with an iris open
    boot.classList.add('nogl');
    tl.to('.boot-line', { scaleX: 1, duration: .7, ease: 'expo.out' }, 0)
      .to(counter, { v: 100, duration: full ? 1.8 : .6, ease: 'power1.inOut', onUpdate: () => { pct.textContent = String(Math.round(counter.v)).padStart(3, '0'); } }, 0)
      .call(() => { scramble(word, 'MOKDAVONY', { dur: .6 }); }, null, F + .1)
      .call(() => { scramble(word, 'DAVID', { dur: .5 }); }, null, F + (full ? 1.1 : .4))
      .to(boot, { clipPath: 'circle(0% at 50% 50%)', duration: 1, ease: 'expo.inOut' }, F + (full ? 1.8 : .8))
      .call(() => heroIn(0), null, F + (full ? 2.0 : 1)).call(done, null, F + (full ? 2.8 : 1.8));
  }
  return tl;
}

function halftoneFace(boot, wait) {
  if (!wait) return Promise.resolve(null);
  const img = new Image(); img.className = 'boot-face'; img.alt = ''; img.decoding = 'async';
  img.width = 585; img.height = 720; img.src = 'media/david-halftone.png';
  return Promise.race([img.decode().then(() => { boot.append(img); return img; }, () => null), new Promise(r => setTimeout(() => r(null), wait))]);
}

let heroScrollOn = false;
// v4: the hero arrives already in place (the swarm printed it); the print head reveals it, then the same
// scroll-away scene and weight morph as heroIn are built on top
function heroPrint(A) {
  const title = $('#hero-title');
  A.print(gsap, () => {
    if (state.tier > 0 && !heroScrollOn) { heroScrollOn = true; heroScroll(); }
    let chars = null;
    if (Split && state.tier >= 2 && !state.touch) { const sp = new Split(title.querySelectorAll('.ht-line'), { type: 'chars', charsClass: 'ch' }); chars = sp.chars; title._chars = chars; }
    heroType(chars);
  });
}
function heroIn(delay = 0) {
  root.classList.remove('intro', 'intro-short');
  const title = $('#hero-title');
  const tl = gsap.timeline({ delay });
  let chars = null;
  if (Split && state.tier >= 2) {
    const sp = new Split(title.querySelectorAll('.ht-line'), { type: 'chars', charsClass: 'ch' });
    chars = sp.chars; title._chars = chars;
    tl.from(chars, { yPercent: 115, rotateX: -85, opacity: 0, transformOrigin: '50% 100% -40px', stagger: { each: .035, from: 'start' }, duration: 1.4, ease: 'expo.out' }, 0);
  } else tl.from(title, { y: 40, opacity: 0, duration: 1.2 }, 0);
  tl.from('.hero-k', { y: 18, opacity: 0, duration: 1 }, .15)
    .from('.hero-lede', { y: 24, opacity: 0, duration: 1.2 }, .35)
    .from('.hero-cta > *', { y: 24, opacity: 0, stagger: .08, duration: 1 }, .5)
    .from('.bar', { yPercent: -100, opacity: 0, duration: 1.2 }, .2)
    .from('.hero-scroll', { opacity: 0, duration: 1 }, .8)
    .from('.rail', { opacity: 0, duration: 1 }, .8);
  // The scroll-away scrub touches the same elements, so it is built only after the entrance has
  // finished: built earlier, it could capture a mid-entrance opacity as its start and hold it.
  tl.eventCallback('onComplete', () => { if (state.tier > 0 && !heroScrollOn) { heroScrollOn = true; heroScroll(); } });
  heroType(chars);
}

// Morphing type: on a fine pointer the hero letters thicken near the cursor (variable 'wght' axis).
function heroType(chars) {
  if (!chars || state.touch || state.tier < 2) return;
  const sets = chars.map(c => gsap.quickTo(c, '--w', { duration: .6, ease: 'power3.out' }));
  chars.forEach(c => { c.style.setProperty('--w', 800); c.style.fontVariationSettings = '"wght" var(--w)'; });
  let rects = [], raf = 0, px = -1e4, py = -1e4;
  const measure = () => { rects = chars.map(c => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2 + scrollY]; }); };
  measure(); addEventListener('resize', measure, { passive: true });
  const upd = () => { raf = 0; for (let i = 0; i < chars.length; i++) { const d = Math.hypot(rects[i][0] - px, rects[i][1] - scrollY - py); const k = Math.max(0, 1 - d / 260); sets[i](Math.round(800 - k * 600)); } };
  $('.hero').addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
  $('.hero').addEventListener('pointerleave', () => { px = py = -1e4; if (!raf) raf = requestAnimationFrame(upd); });
}

function heroScroll() {
  const tl = gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .6 } });
  tl.to('.ht-line:not(.ht-2)', { xPercent: -14, ease: 'none' }, 0)
    .to('.ht-2', { xPercent: 10, ease: 'none' }, 0)
    .to('.hero-title', { yPercent: -30, opacity: 0, ease: 'none' }, 0)
    .to('.hero-lede,.hero-cta,.hero-k', { y: -60, opacity: 0, ease: 'none' }, 0)
    .to('.hero-scroll', { opacity: 0, ease: 'none', duration: .2 }, 0);
  if (V.ok && state.tier >= 2) ST.create({ trigger: '.hero', start: 'top top', end: 'bottom 30%',
    onLeave: () => { if (!owner) V.morph('dust', { dur: 1.6, spread: 1.6, alpha: .32 }); },
    onEnterBack: () => { owner = null; V.morph('ring', { dur: 1.6, spread: 2, alpha: .55, tether: ringTether }); } });
}

/* ---------------- headings ---------------- */
function headings() {
  $$('.split-h').forEach(h => {
    let targets = h;
    if (state.tier <= 1) { gsap.from(h, { y: 30, opacity: 0, duration: 1, scrollTrigger: { trigger: h, start: 'top 85%', once: true } }); return; }
    if (Split) { const sp = new Split(h, { type: 'lines,words', linesClass: 'line', wordsClass: 'w' }); targets = sp.words; }
    gsap.from(targets, { yPercent: 115, rotate: 4, opacity: 0, stagger: .045, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 85%', once: true } });
  });
  $$('.ch-no').forEach(n => {
    gsap.from(n.querySelector('i'), { scaleX: 0, duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: n, start: 'top 88%', once: true } });
    gsap.from(n.querySelectorAll('span'), { opacity: 0, x: -14, stagger: .15, duration: 1, scrollTrigger: { trigger: n, start: 'top 88%', once: true } });
  });
  $$('.ch-head .lede').forEach(l => gsap.from(l, { y: 24, opacity: 0, duration: 1.2, scrollTrigger: { trigger: l, start: 'top 90%', once: true } }));
}

/* ---------------- chapters: the swarm writes the chapter's word in the empty gap above it ---------------- */
// The word is sized to the gap (between the end of the previous section and this heading) and
// tethered to the page, so it scrolls with the gap and can never sit on top of a heading.
function gapFor(ch, head) {
  const hr = head.getBoundingClientRect();
  let prev = ch.previousElementSibling;
  while (prev && !prev.getClientRects().length) prev = prev.previousElementSibling;
  let top = ch.getBoundingClientRect().top;
  if (prev) { const pr = prev.getBoundingClientRect(); top = Math.min(top, pr.bottom - (parseFloat(getComputedStyle(prev).paddingBottom) || 0)); }
  const no = head.querySelector('.ch-no'); const bot = (no || head).getBoundingClientRect().top;
  const pad = Math.max(10, Math.min(24, (bot - top) * .12));
  return { top: top + pad + scrollY, bot: bot - pad + scrollY, h: bot - top - pad * 2 };
}
function chapters() {
  if (!V.ok || state.tier <= 1) return; // lean: no swarm
  if (!V.shape('img:alien')) V.loadImage('alien', 'media/david-alien.webp'); // the '?' chapter draws his face
  // Enter/leave callbacks only schedule a settle; a fast fling crosses several chapters in one
  // tick, and the settle gives the swarm to whichever chapter is really active at the end.
  const list = []; let queued = false;
  const tops = new Map();
  ST.addEventListener('refresh', () => tops.forEach((_, h) => tops.set(h, h.getBoundingClientRect().top + scrollY)));
  const settle = () => {
    queued = false;
    const act = list.filter(c => c.st.isActive).pop();
    if (act) { if (owner !== act.ch) act.show(); }
    else if (owner) { owner = null; V.morph('dust', { dur: 1.5, spread: 1.6, alpha: .3 }); }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(settle); } };
  $$('.chapter[data-word]').forEach(ch => {
    const w = ch.dataset.word, head = ch.querySelector('.ch-head') || ch;
    const show = () => {
      owner = ch;
      const g = gapFor(ch, head);
      if (g.h < 36) { V.morph('dust', { dur: 1.5, spread: 1.6, alpha: .3 }); return; } // no room: stay dust rather than crowd the type
      const face = w === '?';
      // text box height is ~1.8x the cap height; the face uses the whole gap
      const hPx = Math.min(face ? g.h : g.h * .98, face ? 260 : 230), wPx = Math.min(innerWidth * .86, 1100);
      // a human drawn at TX-08 replaces the alien face there (wonder.js loads it as an image)
      const name = (face ? 'img:' + (V.human || 'alien') : 'txt:' + w) + '@' + V.worldLen(hPx).toFixed(3) + ',' + V.worldLen(wPx).toFixed(3);
      // anchored to the heading itself, so a toy above that wakes and grows carries the word along
      // (its page position is cached and re-read on every ScrollTrigger refresh, which follows any
      // layout change, so the per-frame tether never forces a layout)
      const rel = (g.top + g.bot) / 2 - (head.getBoundingClientRect().top + scrollY);
      tops.set(head, head.getBoundingClientRect().top + scrollY);
      V.morph(name, { dur: 1.6, spread: 1.2, alpha: face ? .62 : .58, chaos: 0, tether: () => V.worldY(tops.get(head) + rel - scrollY) });
    };
    const st = ST.create({ trigger: head, start: 'top bottom', end: 'top top', onToggle: queue, refreshPriority: -1 });
    list.push({ ch, st, show });
  });
  // wonder.js asks for the current chapter's shape again (a freshly drawn human)
  on('reshow', () => { const c = list.find(x => x.ch === owner); if (c) c.show(); });
}

/* ---------------- artefacts: materialise ---------------- */
function exhibits() {
  $$('.ex').forEach(ex => {
    const stage = ex.querySelector('.ex-stage');
    const mat = document.createElement('i'); mat.className = 'mat'; stage.append(mat);
    const quick = state.tier <= 1;
    const tl = gsap.timeline({ scrollTrigger: { trigger: ex, start: 'top 80%', once: true } });
    if (quick) {
      mat.remove();
      tl.fromTo(ex.querySelector('.ex-bar'), { '--bar-p': 0 }, { '--bar-p': 1, duration: .9, ease: 'expo.inOut' }, 0)
        .from(stage, { opacity: 0, y: 40, duration: .8, ease: 'expo.out', clearProps: 'transform,opacity' }, .1);
      const note = ex.querySelector('.ex-note');
      if (note) tl.from(note, { y: 24, opacity: 0, duration: .8 }, .3);
      return;
    }
    tl.fromTo(ex.querySelector('.ex-bar'), { '--bar-p': 0 }, { '--bar-p': 1, duration: 1.2, ease: 'expo.inOut' }, 0)
      .from(ex.querySelectorAll('.ex-bar > span'), { opacity: 0, y: 8, stagger: .08, duration: .8 }, 0)
      .fromTo(mat, { opacity: 1, scaleX: 0 }, { scaleX: 1, duration: .45, ease: 'expo.out' }, .05)
      .fromTo(stage, { clipPath: 'inset(49.6% 0% 49.6% 0% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 18px)', duration: quick ? .8 : 1.15, ease: 'expo.inOut', clearProps: 'clipPath' }, .35)
      .to(mat, { opacity: 0, duration: .5 }, quick ? .9 : 1.2);
    if (!quick) tl.fromTo(stage, { x: 0 }, { keyframes: [{ x: 5, duration: .05 }, { x: -4, duration: .05 }, { x: 2, duration: .05 }, { x: 0, duration: .05 }], ease: 'none', clearProps: 'transform' }, 1.35);
    const note = ex.querySelector('.ex-note');
    if (note) tl.from(note.children, { y: 24, opacity: 0, stagger: .07, duration: 1 }, .7);
  });
}

/* ---------------- intake scan ---------------- */
function scan() {
  const card = $('#scan-card'); if (!card) return;
  const beam = card.querySelector('.scan-beam');
  const tl = gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 72%', once: true } });
  tl.from(card, { y: 60, opacity: 0, rotateX: 12, transformPerspective: 900, duration: 1.3 }, 0)
    .fromTo(beam, { yPercent: -100 }, { y: () => card.offsetHeight, yPercent: 0, duration: 1.8, ease: 'power2.inOut' }, .3)
    .add(() => { $$('#readings dd').forEach((d, i) => scramble(d, d.textContent, { dur: .7, delay: i * .12 })); }, .4)
    .to(beam, { opacity: 0, duration: .4 }, 2.1)
    .call(() => { const s = $('#spec-state'); if (s) s.textContent = 'read complete'; }, null, 2.1);
}

/* ---------------- law: weight swells as each rule crosses the middle ---------------- */
function law() {
  $$('.laws li').forEach(li => {
    const t = li.querySelector('.law-t');
    gsap.from(li, { opacity: 0, y: 40, duration: 1.1, scrollTrigger: { trigger: li, start: 'top 90%', once: true } });
    if (state.tier >= 2 && Split) {
      const sp = new Split(t, { type: 'words,chars', wordsClass: 'lw', charsClass: 'ch' });
      heavy.push(gsap.fromTo(sp.chars, { fontVariationSettings: '"wght" 200' }, { fontVariationSettings: '"wght" 850', stagger: { each: .02 }, ease: 'none', scrollTrigger: { trigger: li, start: 'top 80%', end: 'center 45%', scrub: .5 } }));
    } else if (state.tier >= 2) {
      heavy.push(gsap.fromTo(t, { fontVariationSettings: '"wght" 250', x: -30 }, { fontVariationSettings: '"wght" 800', x: 0, ease: 'none', scrollTrigger: { trigger: li, start: 'top 85%', end: 'center 50%', scrub: .5 } }));
    } // lean: the rule simply arrives (font-weight scrubs relayout text every frame)
  });
}

/* ---------------- contact: letters assemble from the void ---------------- */
function contact() {
  const h = $('.contact-h'); if (!h) return;
  let targets = h.querySelectorAll('span');
  if (state.tier <= 1) { gsap.from(targets, { y: 40, opacity: 0, stagger: .1, duration: 1, scrollTrigger: { trigger: '.contact', start: 'top 80%', once: true } }); return; }
  if (Split && state.tier >= 2) targets = new Split(h.querySelectorAll('span'), { type: 'chars', charsClass: 'ch' }).chars;
  heavy.push(gsap.from(targets, { x: () => gsap.utils.random(-300, 300), y: () => gsap.utils.random(-200, 200), rotate: () => gsap.utils.random(-90, 90), opacity: 0, stagger: { each: .02, from: 'random' }, ease: 'none',
    scrollTrigger: { trigger: '.contact', start: 'top 85%', end: 'top 25%', scrub: .7 } }));
}

/* ---------------- rail + nav ---------------- */
function railAndNav() {
  const fill = $('#rail-fill'), tx = $('#rail-tx');
  if (fill) {
    let max = 1; const measure = () => { max = Math.max(1, document.documentElement.scrollHeight - innerHeight); };
    measure(); addEventListener('resize', measure, { passive: true }); new ResizeObserver(measure).observe(document.body);
    const paint = y => { fill.style.transform = `scaleY(${Math.min(1, y / max).toFixed(4)})`; };
    paint(scrollY); onScroll(paint);
  }
  const links = new Map($$('.nav a').map(a => [a.getAttribute('href').slice(1), a]));
  let cur = null;
  const set = id => { if (id === cur) return; cur = id; const ch = id && document.getElementById(id);
    if (tx) tx.textContent = ch?.dataset.tx || 'TX-00'; links.forEach(a => a.classList.remove('on')); if (id) links.get(id)?.classList.add('on'); };
  // a 1px line across the middle of the screen: whichever section straddles it is "current"
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) set(e.target.classList.contains('hero') ? null : e.target.id); }), { rootMargin: '-50% 0px -50% 0px', threshold: 0 });
  $$('.chapter,.hero').forEach(n => io.observe(n));
}

/* ---------------- cursor & magnets ---------------- */
function cursor() {
  if (state.touch || !matchMedia('(pointer: fine)').matches) return;
  const c = $('#cursor'); if (!c) return;
  root.classList.add('has-cursor');
  const xTo = gsap.quickTo(c, 'x', { duration: .35, ease: 'power3' }), yTo = gsap.quickTo(c, 'y', { duration: .35, ease: 'power3' });
  addEventListener('pointermove', e => { xTo(e.clientX); yTo(e.clientY); }, { passive: true });
  document.addEventListener('pointerover', e => {
    const t = e.target;
    c.classList.toggle('text', !!t.closest?.('input[type=text],input[type=number],textarea'));
    c.classList.toggle('hot', !c.classList.contains('text') && !!t.closest?.('a,button,select,input[type=range],.ar-spine,.cm-stall.open,.oc-wear,#tf-svg,.ob-faces'));
  });
  document.addEventListener('pointerleave', () => root.classList.remove('has-cursor'));
  document.addEventListener('pointerenter', () => root.classList.add('has-cursor'));
}
function magnets() {
  if (state.touch) return;
  $$('.magnet').forEach(b => {
    const xTo = gsap.quickTo(b, 'x', { duration: .5, ease: 'elastic.out(1,.4)' }), yTo = gsap.quickTo(b, 'y', { duration: .5, ease: 'elastic.out(1,.4)' });
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * .3); yTo((e.clientY - r.top - r.height / 2) * .4); });
    b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}

export function refresh() { ST?.refresh(); }
