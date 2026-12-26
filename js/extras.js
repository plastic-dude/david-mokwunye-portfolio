// The next wave, loaded on a quiet moment after the opening: the field log's recorder, a bean on
// the scroll rail, phone tilt and shake for the sky, the director's commentary, and the credits.
// Nothing here is needed to read the page, and each part bows out on vessels that cannot carry it.
import { $, $$, state, store, root, toast, vibrate, emit, on, onScroll, idle } from './core.js';
import { start as startLog, note } from './fieldlog.js';

export default async function extras({ V } = {}) {
  // one part per idle period, so no single task carries the whole wave
  for (const part of [startLog, bean, () => sensors(V), commentary, credits]) { part(); await idle(); }
}

/* ---------------- the bean on the rail ----------------
 * An inline SVG bean stands beside the scroll rail at the reader's position. While the page moves
 * its legs walk (CSS keyframes); after eight seconds of stillness it lies down and sleeps. One
 * transform per scroll frame, measured once per resize. */
function bean() {
  const rail = $('.rail'); if (!rail) return;
  const b = document.createElement('div');
  b.className = 'bean'; b.setAttribute('aria-hidden', 'true');
  b.innerHTML = `<svg viewBox="0 0 24 34" width="18" height="26"><g class="bn-body"><ellipse cx="12" cy="13" rx="8.5" ry="11.5" fill="#c9a27a"/><ellipse cx="9.4" cy="8.6" rx="3" ry="4.2" fill="#e6c8a4" opacity=".55"/><g class="bn-eyes"><rect x="7.6" y="10" width="2" height="3.2" rx="1" fill="#1b120d"/><rect x="13.6" y="10" width="2" height="3.2" rx="1" fill="#1b120d"/></g><g class="bn-shut"><path d="M7 12.4h3M13 12.4h3" stroke="#1b120d" stroke-width="1.2" stroke-linecap="round"/></g></g><g class="bn-legs" stroke="#8d6a48" stroke-width="2.2" stroke-linecap="round"><path class="bn-l" d="M9 23.5v6"/><path class="bn-r" d="M15 23.5v6"/></g></svg><i class="bn-z">z</i><i class="bn-z">z</i>`;
  document.body.append(b);
  let top = 0, span = 1, max = 1, walkT = 0, sleepT = 0, lastY = scrollY;
  const walks = state.tier >= 2 && !state.reducedMotion; let stride = -1;
  const measure = () => {
    const r = rail.getBoundingClientRect(); top = r.top; span = r.height;
    max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    // beside the rail where there is a gutter; straddling it on narrow phones, clear of the text
    b.style.right = innerWidth < 420 ? `${Math.max(1, innerWidth - r.right - 7)}px` : `${Math.max(8, innerWidth - r.left + 4)}px`;
    place(scrollY);
  };
  const place = y => { b.style.transform = `translate3d(0,${(top + Math.min(1, y / max) * span - 26).toFixed(1)}px,0)`; };
  const wake = () => { b.classList.remove('sleep'); clearTimeout(sleepT); sleepT = setTimeout(() => b.classList.add('sleep'), 8000); };
  // lean phones: no per-frame work at all. The bean waits for the scroll to settle, then hops to its
  // new spot on a compositor transition.
  let settle = 0;
  if (!walks) b.classList.add('hops');
  onScroll(y => {
    if (walks) place(y); else { clearTimeout(settle); settle = setTimeout(() => place(scrollY), 160); }
    const up = y < lastY; if (up !== b.classList.contains('up')) b.classList.toggle('up', up); lastY = y;
    // its feet are tied to distance, not to a clock: one stride per 34px scrolled, so it walks exactly
    // as fast as you scroll and costs nothing when you stop (no running animation at all)
    if (walks) {
      if (!b.classList.contains('walk')) b.classList.add('walk');
      const st = (y / 34 | 0) & 1; if (st !== stride) { stride = st; b.classList.toggle('step', !!st); }
      clearTimeout(walkT); walkT = setTimeout(() => b.classList.remove('walk'), 220);
    }
    wake();
  });
  addEventListener('pointerdown', wake, { passive: true });
  // measure only inside ResizeObserver callbacks (layout is already settled there, so the reads are
  // free); its first callback arrives right after it starts observing
  let first = true, rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(measure, 250); }, { passive: true });
  new ResizeObserver(() => { measure(); if (first) { first = false; b.classList.add('in'); } }).observe(document.body);
  wake();
}

/* ---------------- tilt and shake ----------------
 * Tilting the phone aims the sky (and Uranus) the way a mouse does on a desk; a hard shake scatters
 * the stars. iOS asks for permission, which can only be requested from a tap, so this is a button.
 * No WebGL: the CSS planet moves instead. Reduced motion: not offered. */
function sensors(V) {
  if (!state.touch || state.reducedMotion || !('DeviceOrientationEvent' in window)) return;
  const cta = $('.hero-cta'); if (!cta) return;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'btn ghost sm tilt-btn'; btn.setAttribute('aria-pressed', 'false');
  btn.innerHTML = '<span>Steer the sky with your phone</span>';
  cta.append(btn);
  const sky = V?.ok ? V : null, gsap = window.gsap;
  const planet = $('.void-fallback .fb-planet');
  const px = !sky && planet && gsap ? gsap.quickTo(planet, 'x', { duration: .6, ease: 'power3' }) : null;
  const py = !sky && planet && gsap ? gsap.quickTo(planet, 'y', { duration: .6, ease: 'power3' }) : null;
  let onOff = false, g0 = null, b0 = null, got = false, lastShake = 0, prev = null;
  const orient = e => {
    if (e.gamma == null) return; got = true;
    if (g0 === null) { g0 = e.gamma; b0 = e.beta; }
    const x = (e.gamma - g0) / 22, y = -(e.beta - b0) / 22;
    if (sky) sky.aim(x, y); else if (px) { px(x * 18); py(-y * 18); }
  };
  const motion = e => {
    const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; got = true;
    if (prev) {
      const d = Math.abs(a.x - prev.x) + Math.abs(a.y - prev.y) + Math.abs(a.z - prev.z);
      const now = performance.now();
      if (d > 34 && now - lastShake > 1200) { lastShake = now; scatter(); }
    }
    prev = { x: a.x, y: a.y, z: a.z };
  };
  function scatter() {
    vibrate(40);
    if (sky) sky.scatter(1);
    else if (gsap) burst();
    emit('sky', 'Shook the vessel. The stars scattered.');
  }
  async function enable() {
    try {
      const ask = [window.DeviceOrientationEvent?.requestPermission, window.DeviceMotionEvent?.requestPermission];
      if (typeof ask[0] === 'function') {
        const r = await DeviceOrientationEvent.requestPermission();
        if (typeof ask[1] === 'function') await DeviceMotionEvent.requestPermission().catch(() => 'denied');
        if (r !== 'granted') { toast('No sensor access, no problem: drag a finger across the sky instead.'); return; }
      }
    } catch { toast('This browser would not share its motion sensors. Drag across the sky instead.'); return; }
    addEventListener('deviceorientation', orient, { passive: true });
    addEventListener('devicemotion', motion, { passive: true });
    onOff = true; g0 = null; got = false; btn.setAttribute('aria-pressed', 'true');
    btn.firstChild.textContent = 'Sky steering on · tap to stop';
    toast('Tilt to steer the sky. Shake hard to scatter the stars.');
    emit('sky', 'Let me read its motion sensors. Tilting now steers my sky.');
    setTimeout(() => { if (onOff && !got) { disable(); toast('This vessel has no motion sensors I can read. Drag across the sky instead.'); } }, 1800);
  }
  function disable() {
    removeEventListener('deviceorientation', orient); removeEventListener('devicemotion', motion);
    onOff = false; btn.setAttribute('aria-pressed', 'false'); btn.firstChild.textContent = 'Steer the sky with your phone';
    if (sky) sky.aim(0, 0); else if (px) { px(0); py(0); }
  }
  btn.addEventListener('click', () => (onOff ? disable() : enable()));
  // the no-WebGL sky has no stars to move, so a shake throws a handful of CSS ones
  function burst() {
    const host = document.createElement('div'); host.className = 'star-burst'; host.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 18; i++) host.append(document.createElement('i'));
    document.body.append(host);
    gsap.fromTo(host.children, { x: 0, y: 0, opacity: 1, scale: 1 }, {
      x: () => (Math.random() - .5) * innerWidth * .9, y: () => (Math.random() - .5) * innerHeight * .9,
      opacity: 0, scale: () => .4 + Math.random(), duration: 1.4, ease: 'power3.out', onComplete: () => host.remove(),
    });
  }
}

/* ---------------- director's commentary ----------------
 * A toggle in the bar. When it is on, a note sits beside each effect saying how it was built. The
 * notes are written into the page the first time it is switched on, never before. */
const NOTES = [
  ['#top .hero-inner', 'append', 'The sky is one fragment shader in raw WebGL: three layers of hashed stars and Uranus as a lit sphere with tilted rings. The opening swarm samples the alien face on a hexagonal halftone grid, so each particle lands on its own dot. On lean phones the sky renders into a smaller framebuffer and idles at a slow twinkle when nothing moves.'],
  ['#specimen', 'append', 'Before anything moves, the page picks a quality tier from your cores, memory and GPU name. A frame governor then watches real frames and drops a tier if they run slow. Everything below obeys that tier.'],
  ['#specimen', 'append', 'The tab icon is alive too. js/favicon.js redraws Uranus on a 64 px canvas and swaps the page\'s icon link for the canvas\' PNG data URL, but only when something changes: the ring fills with lime as you read, the alien opens its eyes when you leave the tab (blinking once a tick, since hidden tabs only get one timer a second) and winks when you come back, a comet runs round the ring while an answer is being written, and a lime moon joins the orbit for each secret. There is no animation loop: at most ten frames a second while something moves, none when nothing does, and with reduced motion it only changes state. Safari ignores live icons and keeps the still SVG.'],
  ['#film .ch-head', 'append', 'Each artefact is its own ES module, imported only as you approach it. Its typefaces are fetched a screen earlier, so its skin swaps in once, already decoded, on an idle moment rather than a scroll frame.'],
  ['#bench-chunks .bench-copy', 'append', 'Real pixels, real hashes: the frame is drawn on a 2D canvas, each chunk\'s raw RGBA is digested with WebCrypto SHA-256, and the seeded random source is a 32-bit mulberry generator.'],
  ['#bench-chain .bench-copy', 'append', 'Each seal is computed in your browser: SHA-256 of the previous seal, the event name and its text. The verifier recomputes the chain and GSAP walks it block by block; the first mismatch shakes.'],
  ['#bench-qa .bench-copy', 'append', 'Each frame is drawn on its own 96×54 canvas, then read back with getImageData. Black is mean Rec. 709 luma under 12; frozen is a mean absolute difference under 0.5 from the frame before; a cut is a difference spike over 14, matched to the plan within two frames. The critic sorts faults by severity and repaints only the three worst canvases.'],
  ['#bench-bean .bench-copy', 'append', 'The frame is a level pinhole camera written out by hand: every object is scaled by k·d/(d+z), so the wall and the plant swell as a longer lens walks the camera back. GSAP tweens the distance and the framing together, which is all a dolly zoom is. Each gesture is a timeline over four joint angles; the floor plan is the same numbers on a log scale.'],
  ['#bench-duel .bench-copy', 'append', 'The fight is a pure function of its input log: integer positions, integer frame counters and an xorshift32 random source kept inside the state. A fixed 60 Hz step runs under whatever rate your screen draws at (30 on lean phones), each step folds the state into an FNV-1a trace, and the checkpoints are sealed with WebCrypto SHA-256. The nudge replays a copy of the log with one input change delayed by one frame and reports the first frame whose trace differs.'],
  ['#bench-swatch .bench-copy', 'append', 'One V-stitch tile is drawn once into a tiny canvas and used as a repeating pattern, so a whole row is a single fillRect, and knitting a 164-stitch row costs the same as a 4-stitch one. The width comes from the same grading module the table uses, and the rows alternate direction like flat knitting.'],
  ['#bench-brain .bench-copy', 'append', 'Working memory is a sort by weight × e^(−age/12 h), cut at seven. Sleep jumps the clock to the next 03:00 and seeds salience from emotional tagging. Cards move with a FLIP: their old boxes are read, the lists re-render, and the Web Animations API plays each card back from where it was, on the compositor.'],
  ['#ex-terrafide .tfp-verify', 'append', 'The glyph is the passport\'s SHA-256 laid out bit by bit, 16×16, as one SVG path. Moving a corner by one map unit changes the record, and the red cells are the bits that flipped: about half of them, which is what a good hash does with any change at all.'],
  ['#human .draw-stage', 'before', 'The certificate is a 1080×1350 canvas: your sketch copied in, the verdict, a SHA-256 of your strokes, and a Uranus seal. It becomes a PNG through toBlob and an object URL, so it exists only on your device until you save it.'],
  ['#hive .ch-head', 'append', 'The hive is Canvas 2D on a frame loop that stops whenever it leaves the screen, as every toy here does. Lanes and rules are taken from his agents\' READMEs.'],
  ['#galaxy .ch-head', 'append', 'Star size is the log of each repository\'s real code bytes from the GitHub API; lines join each theme\'s repos in the order they were opened. Private stars are described, never linked.'],
  ['#mission', 'append', 'Read from the GitHub API once, on 22 December 2026, and written into a JavaScript module, so this page asks GitHub for nothing. Bar colours are GitHub\'s own language colours.'],
  ['#human .ch-head', 'append', 'Your drawing is judged by a few honest heuristics over its strokes: how many close into loops (heads, eyes), how many run straight (limbs), and how tall it stands. Specimens are filed only on this device.'],
  ['#ask .ask-copy', 'append', 'No model and no server. tools/build-mind.mjs reads his READMEs and this page and bakes about 330 passages into js/mind-data.js: a vocabulary, inverse document frequencies and a sparse term vector per passage. Your question is stemmed the same way (js/mind-text.js) and scored with BM25; a lexicon of 24 skills and a set of intent rules decide what kind of answer it is, and js/mind.js composes it from the passages that came back. A job description is split into requirements, each scored against the skills with proof. The 110 KB index is fetched from this site only when you start typing.'],
  ['#top .hero-inner', 'append', 'The arrival is printed by the swarm: js/arrival.js walks the hero\'s text nodes, measures every word with a DOM Range, draws it into the particle sampler\'s canvas in its own computed font at its real position, and the particles fly there. A print head then swaps the dots for the DOM with a clip-path per element, timed to the beam.'],
  ['#ex-meridian .ma-view', 'append', 'One draw function for every preset. Low draws into a canvas at 0.45 of the size and lets CSS scale it up with image-rendering: pixelated; spray particles and shadow blur are the only other things a preset changes.'],
  ['#ex-moneywey .mw-try', 'append', 'The same normalisation as its builder: upper-case, titles dropped, punctuation gone, then every query word must prefix a word of the record, in any order. The shard names are the first two letters of each word (three for the busiest prefixes).'],
  ['#yourcut', 'append', 'Written by js/director.js from what this tab saw: which exhibit sat in the middle of the screen and for how long, what you asked the alien, which bench buttons you pressed. It is a JavaScript object in this tab and nothing else; the same memory decides whether to splice a chapter in earlier, and only ever moves one that is still below you.'],
  ['#obs', 'append', 'Every line comes from events this tab already receives: scroll, visibility, resize and one IntersectionObserver. The log is a JavaScript array, and nothing on this site calls fetch, XHR or a beacon: there is nowhere for it to go.'],
  ['#roll', 'append', 'The credits are one transform tween on one list, tied to your scroll and sized by a ResizeObserver so nothing forces a layout. On lean phones and with reduced motion they stay a plain list.'],
  ['#ends', 'append', 'The bean on the scroll rail is an inline SVG moved by one transform per scroll frame. Its feet are tied to distance, one stride per 34 pixels scrolled, so no animation runs at all; after eight seconds of stillness it lies down. Lean phones get no per-frame work: their bean waits for the scroll to settle, then hops. On phones, tilt and shake read DeviceOrientation and DeviceMotion, behind iOS\'s permission prompt.'],
];
function commentary() {
  const btn = $('#dc-toggle'); if (!btn) return;
  let built = false;
  const build = () => {
    if (built) return; built = true;
    NOTES.forEach(([sel, where, text]) => {
      const t = $(sel); if (!t) return;
      const n = document.createElement('aside'); n.className = 'dc-note';
      n.innerHTML = '<b>Director\'s commentary</b>'; n.append(document.createTextNode(text));
      if (where === 'append') t.append(n); else t.before(n);
    });
  };
  const set = (onOff, say) => {
    if (onOff) build();
    root.classList.toggle('commentary', onOff); btn.setAttribute('aria-pressed', String(onOff));
    store.set('dc', onOff);
    if (say) { toast(onOff ? 'Director\'s commentary on: each effect now says how it was built.' : 'Commentary off. Back to the magic.'); emit('commentary', onOff); }
    idle().then(() => window.ScrollTrigger?.refresh());
  };
  btn.addEventListener('click', () => set(!root.classList.contains('commentary'), true));
  window.__dcReady = true;
  if (store.get('dc', false)) set(true, false);
}

/* ---------------- credits ----------------
 * After contact, the film ends properly: a credits roll, then a "transmission ends" card. */
function credits() {
  const roll = $('#roll'), list = roll?.querySelector('.roll-list'), win = roll?.querySelector('.roll-win'), btn = $('#roll-btn');
  const gsap = window.gsap;
  if (!roll || !gsap || state.reducedMotion) return; // static list: already readable
  if (state.tier <= 1) { endCard(gsap); return; }   // lean phones: the plain list, and the end card
  // nothing is measured or restyled until the reader is a few screens away, and then on a quiet moment
  const near = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; near.disconnect(); idle().then(() => rollCredits(roll, list, win, btn, gsap)); }, { rootMargin: '1500px 0px' });
  near.observe(roll);
}
function rollCredits(roll, list, win, btn, gsap) {
  roll.classList.add('rolling');
  // sizes come from a ResizeObserver (read after layout, never forcing one); the roll is built on
  // its first callback and its distances are kept current by the later ones
  let wh = 0, lh = 0, built = false;
  const ro = new ResizeObserver(es => {
    for (const e of es) { if (e.target === win) wh = e.contentRect.height; else lh = e.contentRect.height; }
    if (!built && wh && lh) { built = true; build(); }
  });
  ro.observe(win); ro.observe(list);
  clearBar(win);
  function build() {
  const dist = () => lh + wh;
  gsap.set(list, { y: wh });
  let tw;
  if (state.tier >= 2 && window.ScrollTrigger) {
    // scrubbed: the roll moves as the reader descends through it
    tw = gsap.fromTo(list, { y: () => wh }, { y: () => -lh, ease: 'none',
      scrollTrigger: { trigger: roll, start: 'top 85%', end: 'bottom 15%', scrub: .6, invalidateOnRefresh: true } });
  } else {
    // lean: one linear tween that plays while the window is on screen, with a pause button
    tw = gsap.fromTo(list, { y: () => wh }, { y: () => -lh, ease: 'none', duration: () => dist() / 42, repeat: -1, paused: true });
    btn.hidden = false;
    let user = false;
    btn.addEventListener('click', () => { user = !user; btn.textContent = user ? 'Play the credits' : 'Pause the credits'; user ? tw.pause() : tw.play(); });
    // it rolls while the window is on screen and the reader is still (a lean phone gets one job at a time)
    let vis = false, st = 0;
    const sync = () => { if (vis && !user) tw.play(); else tw.pause(); };
    new IntersectionObserver(es => { vis = es[es.length - 1].isIntersecting; sync(); }).observe(win);
    onScroll(() => { if (!vis) return; tw.pause(); clearTimeout(st); st = setTimeout(sync, 350); });
  }
  }
  endCard(gsap);
}

/* The roll window scrolls up beneath the transparent top bar. While it is on screen, each scroll frame
 * reads where its top is and how far the bar (plus the now-playing pill, when it shows) reaches into it,
 * and writes that as one custom property: the window's top fade starts below the bar, so no credit is
 * ever readable under the logo and buttons. No animation; nothing runs while the window is off screen. */
function clearBar(win) {
  const bar = $('.bar'), np = $('.np');
  let vis = false, last = -1;
  const set = () => {
    if (!vis) return;
    let edge = bar ? bar.getBoundingClientRect().bottom : 0;
    if (np && np.classList.contains('on')) edge = Math.max(edge, np.getBoundingClientRect().bottom);
    const c = Math.max(0, Math.round(edge + 6 - win.getBoundingClientRect().top));
    if (c !== last) { last = c; win.style.setProperty('--clr', c + 'px'); }
  };
  new IntersectionObserver(es => { vis = es[es.length - 1].isIntersecting; set(); }).observe(win);
  onScroll(set); addEventListener('resize', set, { passive: true });
  if (np) new MutationObserver(set).observe(np, { attributes: true, attributeFilter: ['class'] });
  // the page above can grow without a scroll (the field log gains a line): measure again when it does
  new ResizeObserver(set).observe(document.body);
}

// the end card arrives like the last frame of a film: a line draws, the words resolve
function endCard(gsap) {
  const ends = $('#ends');
  if (ends) {
    gsap.set(ends.children, { opacity: 0, y: 18 });
    new IntersectionObserver((es, o) => { if (!es.some(e => e.isIntersecting)) return; o.disconnect();
      ends.classList.add('lit');
      gsap.to(ends.children, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: .18, delay: .25 });
      note('Reached the end of the transmission.');
    }, { rootMargin: '0px 0px -20% 0px' }).observe(ends);
  }
}
