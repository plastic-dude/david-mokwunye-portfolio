// Shared helpers. Everything is relative and local: no network, no globals beyond window.alien (and its old alias window.mokdavony).
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const root = document.documentElement;

export const store = {
  get(k, d) { try { const v = localStorage.getItem('mok:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mok:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
const nav = navigator;
const conn = nav.connection || {};
export const state = {
  reducedMotion: mqReduce.matches,
  touch: matchMedia('(pointer: coarse)').matches,
  lowEnd: (nav.hardwareConcurrency || 4) <= 4 || (nav.deviceMemory || 4) <= 3,
  saveData: !!conn.saveData,
  lowPower: false,
  lowPowerReason: '',
  tier: 2,          // 0 static · 1 lean (TECNO-class) · 2 standard · 3 full; set by tier.js, may drop at runtime
  tierReason: '',
  gpu: '',
};
mqReduce.addEventListener?.('change', e => { state.reducedMotion = e.matches; emit('motion'); });

export const bus = new EventTarget();
export const emit = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));
export const on = (name, fn) => bus.addEventListener(name, e => fn(e.detail));

export function setLowPower(onOff, reason = '') {
  state.lowPower = onOff; state.lowPowerReason = reason;
  root.classList.toggle('low-power', onOff);
  const b = document.getElementById('lp-toggle');
  if (b) b.setAttribute('aria-pressed', String(onOff));
  emit('power', { on: onOff, reason });
}

/** Deterministic RNG (mulberry32): same seed, same sky, same frames. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Run fn(dt, t) on animation frames only while el is on screen and the tab is visible.
 * Caps at 30 fps on low-end devices or in low-power mode. With reduced motion, draws once per kick().
 */
export function loop(el, fn, opts = {}) {
  let visible = false, raf = 0, last = 0, acc = 0, running = true;
  const frame = (now) => {
    raf = 0;
    if (!running || !visible || document.hidden) return;
    const cap = (state.tier <= 1 || state.lowPower) ? 1000 / 30 : 0;
    const dt = last ? Math.min(64, now - last) : 16;
    acc += dt; last = now;
    if (cap && acc < cap) { raf = requestAnimationFrame(frame); return; }
    const step = acc; acc = 0;
    fn(step / 1000, now / 1000);
    if (!state.reducedMotion || opts.always) raf = requestAnimationFrame(frame);
  };
  const start = () => { if (!raf && running) { last = 0; raf = requestAnimationFrame(frame); } };
  const io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; if (visible) start(); }, { rootMargin: '80px' });
  io.observe(el);
  const onVis = () => { if (!document.hidden) start(); };
  document.addEventListener('visibilitychange', onVis);
  on('motion', start); on('power', start);
  return { kick: start, stop() { running = false; io.disconnect(); document.removeEventListener('visibilitychange', onVis); if (raf) cancelAnimationFrame(raf); } };
}

/** Size a canvas to its CSS box. Returns {ctx,w,h,dpr}. Clamps DPR for low-end phones. */
export function fitCanvas(canvas, maxDpr = 2) {
  const dpr = Math.min(window.devicePixelRatio || 1, state.tier <= 1 ? 1.25 : maxDpr);
  const r = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h, dpr };
}

export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids) if (k != null) n.append(k);
  return n;
}

let toastT = 0;
export function toast(msg, ms = 3200) {
  const t = document.getElementById('toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

export function vibrate(p) { try { if (!state.reducedMotion) nav.vibrate?.(p); } catch { /* unsupported */ } }

// Secrets registry
export const SECRETS = {
  terminal: 'Opened the terminal', konami: 'Got abducted', human: 'Found human mode', eye: 'Was watched',
  uranus: 'Poked Uranus', truename: 'Learned the true name', sudo: 'Tried to become root', decode: 'Decoded the transmission', beans: 'Summoned the beans', spell: 'Spoke a word the page knows',
  trailer: 'Let the site film itself', curl: 'Curled the alien', fight: 'Answered a fight link', slate: 'Found the director\'s slate',
  juice: 'Remembered Juice WRLD · 999',
  // v4: one per new exhibit or brain (js/discover.js, js/mind.js, js/ex/monkeypost.js)
  alienus: 'Met Alienus, the real assistant', challenge: 'Challenged the alien to a duel', nepa: 'Survived NEPA taking light',
  foxtwo: 'Called Fox Two', ojoro: 'Called Ojoro on a cheating captain',
};
export function secret(id) {
  const found = store.get('secrets', []);
  if (!SECRETS[id] || found.includes(id)) return;
  found.push(id); store.set('secrets', found);
  updateSecretCount();
  toast(`Secret ${found.length}/${Object.keys(SECRETS).length}: ${SECRETS[id]}`);
  emit('secret', id);
}
export function updateSecretCount() {
  const n = store.get('secrets', []).length;
  const c = document.getElementById('secret-count'); if (c) c.textContent = n;
}

/** Time in Uturu (Africa/Lagos), independent of the visitor's zone. */
export function lagosNow() {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hour12: false });
  const [h, m] = f.format(new Date()).split(':').map(Number);
  return { h: h % 24, m, text: f.format(new Date()) };
}

export async function sha256(text) {
  if (!crypto?.subtle) return null;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
}

/* ---------- one scroll hub ----------
 * A single passive scroll listener for the whole page, throttled to one rAF. Subscribers get
 * (y, dy, dt) once per frame at most, and only while the page is actually scrolling. */
const scrollSubs = new Set();
let sRaf = 0, sLastY = 0, sLastT = 0;
export const scrollState = { y: 0, vel: 0, at: 0 };
function scrollFrame(now) {
  sRaf = 0;
  const y = window.scrollY, dt = sLastT ? Math.max(1, now - sLastT) : 16, dy = y - sLastY;
  scrollState.y = y; scrollState.vel = dy / dt; scrollState.at = now;
  sLastY = y; sLastT = now;
  scrollSubs.forEach(fn => fn(y, dy, dt));
}
export function onScroll(fn) {
  if (!scrollSubs.size) {
    sLastY = scrollState.y = window.scrollY;
    addEventListener('scroll', () => { if (!sRaf) sRaf = requestAnimationFrame(scrollFrame); }, { passive: true });
  }
  scrollSubs.add(fn);
  return () => scrollSubs.delete(fn);
}

/* ---------- idle work queue ----------
 * Heavy one-off setup (artefact wiring, shape sampling) runs one job per idle period so no single
 * task blocks input. Falls back to a short timeout where requestIdleCallback is missing (Safari). */
const idleQ = []; let idleBusy = false;
const ric = window.requestIdleCallback ? (fn, o) => requestIdleCallback(fn, o) : fn => setTimeout(() => fn({ timeRemaining: () => 8, didTimeout: false }), 32);
function pumpIdle() {
  if (idleBusy || !idleQ.length) return;
  idleBusy = true;
  ric(() => { const job = idleQ.shift(); idleBusy = false; try { job(); } finally { pumpIdle(); } }, { timeout: 3000 });
}
/** Resolve on a quiet moment. Chained calls run one per idle period. */
export function idle() { return new Promise(res => { idleQ.push(res); pumpIdle(); }); }

/* ---------- lean reveals ----------
 * On the lean tier, one-shot ScrollTriggers ("play once when it comes into view") are swapped for a
 * single shared IntersectionObserver. Same tweens, same look; no per-element scroll bookkeeping. */
let revealIO = null; const revealMap = new Map();
function revealObserver() {
  if (revealIO) return revealIO;
  revealIO = new IntersectionObserver(es => es.forEach(e => {
    // fire when it enters the lower part of the screen, or if the reader is already past it
    if (!e.isIntersecting && e.boundingClientRect.bottom > 0) return;
    const list = revealMap.get(e.target); revealMap.delete(e.target); revealIO.unobserve(e.target);
    list?.forEach(fn => fn());
  }), { rootMargin: '0px 0px -12% 0px' });
  return revealIO;
}
export function whenSeen(target, fn) {
  const el = typeof target === 'string' ? document.querySelector(target) : (target && target.nodeType ? target : target?.[0]);
  if (!el) { fn(); return; }
  if (!revealMap.has(el)) { revealMap.set(el, []); revealObserver().observe(el); }
  revealMap.get(el).push(fn);
}
/** Patch gsap so `scrollTrigger: { once: true }` (no scrub, no callbacks) becomes an IO-played paused tween.
 *  Used on every animated tier: it cuts the ScrollTrigger count, and it avoids a ScrollTrigger quirk where
 *  one-shot triggers created after their start has already scrolled past kill themselves mid-refresh.
 *  `simplify` (lean only) also replaces reveals inside artefact stages with one CSS fade per block. */
export function leanReveals(gsap, simplify = true) {
  if (!gsap || gsap.__lean) return; gsap.__lean = true;
  const plain = st => st && typeof st === 'object' && st.once && !st.scrub && !st.pin && !st.onUpdate && !st.onToggle && !st.onLeave && !st.onEnterBack;
  const take = vars => {
    const st = vars?.scrollTrigger; if (!plain(st)) return null;
    const { scrollTrigger, ...rest } = vars; rest.paused = true;
    return { rest, trigger: st.trigger, onEnter: st.onEnter };
  };
  const arm = (anim, t) => { whenSeen(t.trigger, () => { t.onEnter?.(); anim.restart(true); }); return anim; };
  // Reveals *inside* an artefact's stage are simplified further: no per-element GSAP tween at all.
  // The trigger block waits hidden and fades up with a CSS animation (opacity + translate run on
  // the compositor, not the main thread). Tweens that carry callbacks still run, jumped to their end.
  const resolve = tr => typeof tr === 'string' ? document.querySelector(tr) : (tr && tr.nodeType ? tr : tr?.[0]);
  const inStage = tr => { if (!simplify) return null; const el = resolve(tr); return el && el.parentElement?.closest('.ex-stage') ? el : null; };
  const hasCb = v => v && (v.onStart || v.onComplete || v.onUpdate);
  const fade = el => { el.classList.add('lean-wait'); whenSeen(el, () => { el.classList.remove('lean-wait'); el.classList.add('lean-in'); }); };
  const dummy = () => gsap.set({}, {});
  const simple = (anim, t, el) => { fade(el); whenSeen(el, () => { t.onEnter?.(); anim.progress(1, false); }); return anim; };
  for (const m of ['to', 'from']) {
    const orig = gsap[m].bind(gsap);
    gsap[m] = (targets, vars) => {
      const t = take(vars); if (!t) return orig(targets, vars);
      const el = inStage(t.trigger);
      if (el && !hasCb(vars)) { fade(el); return dummy(); }
      if (el && m === 'from') return simple(orig(targets, t.rest), t, el);
      return arm(orig(targets, t.rest), t);
    };
  }
  const oft = gsap.fromTo.bind(gsap);
  gsap.fromTo = (targets, a, b) => {
    const t = take(b); if (!t) return oft(targets, a, b);
    const el = inStage(t.trigger);
    if (el && !hasCb(b)) { fade(el); return dummy(); }
    return arm(oft(targets, a, t.rest), t);
  };
  const otl = gsap.timeline.bind(gsap);
  gsap.timeline = vars => {
    const t = take(vars); if (!t) return otl(vars);
    const el = inStage(t.trigger);
    return el ? simple(otl(t.rest), t, el) : arm(otl(t.rest), t);
  };
  // ScrollTrigger.create: one-shot onEnter triggers and on/off-screen loop toggles become IO too
  const ST = window.ScrollTrigger; if (!ST || ST.__lean) return; ST.__lean = true;
  const ocr = ST.create.bind(ST);
  const stub = { kill() {}, disable() {}, enable() {}, refresh() {}, isActive: false, progress: 0 };
  ST.create = (vars, anim) => {
    const v = vars || {};
    // anything bound to an animation (gsap passes it as the 2nd argument), scrubbed or pinned stays a ScrollTrigger
    if (anim || v.scrub || v.pin || v.onUpdate || v.animation) return ocr(vars, anim);
    if (v.once && v.onEnter && !v.onToggle) { whenSeen(v.trigger, v.onEnter); return stub; }
    if (v.onToggle && !v.onEnter && !v.onLeave && v.start === 'top bottom' && v.end === 'bottom top') {
      const el = typeof v.trigger === 'string' ? document.querySelector(v.trigger) : v.trigger;
      if (!el) return stub;
      const self = { isActive: false };
      new IntersectionObserver(es => { const on = es[es.length - 1].isIntersecting; if (on !== self.isActive) { self.isActive = on; v.onToggle(self); } }).observe(el);
      return stub;
    }
    return ocr(vars, anim);
  };
}
