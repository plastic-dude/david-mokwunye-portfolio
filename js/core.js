// Shared helpers. Everything is relative and local: no network, no globals beyond window.mokdavony.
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
    const cap = (state.lowEnd || state.lowPower) ? 1000 / 30 : 0;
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
  const dpr = Math.min(window.devicePixelRatio || 1, state.lowEnd ? 1.5 : maxDpr);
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
  uranus: 'Poked Uranus', truename: 'Learned the true name', sudo: 'Tried to become root', decode: 'Decoded the transmission', beans: 'Summoned the beans',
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
