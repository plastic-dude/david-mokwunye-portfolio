// The music bed: the tracks in playlist.js, played by plain <audio> elements (same-origin files, no
// other requests). On by default, but browsers only let a page make sound after a human gesture, so
// the first wheel, scroll, touch, key or press asks to play; if the browser refuses (a scroll is not
// always a "user activation"), the request is retried on every later gesture until one counts, and
// then the listeners go. Nothing is fetched before that first ask (preload="none").
// The ♪ in the bar mutes and unmutes; the choice lives in this tab's session. Reduced motion does not
// mute. The generated WebAudio score (sound.js) stays quiet while a track plays; its interaction cues
// still sound, and the music ducks under them. Hidden tab: paused; back: resumed unless muted.
import { $, on, emit } from './core.js';
import { TRACKS } from './playlist.js';

const KEY = 'mok:mute', VOL = .8, FADE_IN = 2000, XFADE = 1500, DUCK = .6;
const GESTURES = ['wheel', 'scroll', 'touchstart', 'touchmove', 'touchend', 'pointerdown', 'keydown', 'click'];
const ss = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } } };

let muted = ss.get(KEY) === '1', idx = 0, cur = null, playing = false, started = false, asking = false, armed = false, failed = false;
let duckUntil = 0, duck = 1, raf = 0, wasPlaying = false, npTimer = 0;
const pool = [];   // two <audio> slots, alternated for crossfades
const fades = new Map(); // el → { from, to, t0, ms, stop }
const btn = $('#snd-toggle'), np = $('#np');

function slot() {
  let el = pool.find(a => a !== cur);
  if (!el) {
    el = document.createElement('audio');
    el.preload = 'none'; el.volume = 0; el._g = 0;
    el.addEventListener('timeupdate', () => { if (el === cur && !el._xf && el.duration && el.duration - el.currentTime <= XFADE / 1000) next(true); });
    el.addEventListener('ended', () => { if (el === cur && !el._xf) next(false); });
    el.addEventListener('error', () => { if (el === cur) fail(); });
    pool.push(el);
  }
  return el;
}
const load = (el, i) => { const t = TRACKS[i]; if (el._src !== t.src) { el._src = t.src; el.src = t.src; } el._xf = false; el.currentTime = 0; };

// one rAF loop drives every fade and the duck; it sleeps when nothing moves
function tick() {
  raf = 0; const now = performance.now();
  const dTarget = now < duckUntil ? DUCK : 1; duck += (dTarget - duck) * (dTarget < duck ? .35 : .08); if (Math.abs(dTarget - duck) < .005) duck = dTarget;
  for (const [el, f] of fades) {
    const k = Math.min(1, (now - f.t0) / f.ms); el._g = f.from + (f.to - f.from) * k;
    if (k >= 1) { fades.delete(el); if (f.stop) { el.pause(); el._g = 0; } }
  }
  for (const el of pool) { try { el.volume = Math.max(0, Math.min(1, el._g * VOL * duck)); } catch { /* iOS: volume is read-only */ } }
  if (fades.size || duck !== dTarget || now < duckUntil) raf = requestAnimationFrame(tick);
}
const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
const ramp = (el, to, ms, stop = false) => { fades.set(el, { from: el._g, to, t0: performance.now(), ms, stop }); wake(); };

function show(ms = 7000) {
  if (!np) return;
  const t = TRACKS[idx];
  np.innerHTML = `<span class="np-k">♪<span class="np-rx"> RECEIVING</span></span><span class="np-sep"> · </span><b class="np-t"></b><span class="np-a"></span>`;
  np.querySelector('.np-t').textContent = t.title; np.querySelector('.np-a').textContent = ` — ${t.artist}${t.tag ? ' ' + t.tag : ''}`;
  np.hidden = false; void np.offsetWidth; np.classList.add('on');
  clearTimeout(npTimer); if (ms) npTimer = setTimeout(hide, ms);
}
function hide() { if (!np) return; np.classList.remove('on'); clearTimeout(npTimer); npTimer = setTimeout(() => { if (!np.classList.contains('on')) np.hidden = true; }, 400); }
function paint() {
  btn?.setAttribute('aria-pressed', String(!muted));
  btn?.setAttribute('title', muted ? 'Soundtrack muted: press to play' : 'Soundtrack on: press to mute');
  document.documentElement.dataset.music = muted ? 'muted' : playing ? 'playing' : 'waiting';
}

// SFX engine (the WebAudio cues). Only built once the page has been granted sound.
const sfx = on => import('./sound.js').then(m => { m.setBed(failed); return m.toggle(on, { quiet: !failed }); }).catch(err => console.error('sound failed', err));

function begin() {
  playing = true; started = true; paint();
  cur._g = 0; ramp(cur, 1, FADE_IN); show(); sfx(true);
  emit('music', { playing: true, track: TRACKS[idx] });
}
function ask() {
  if (muted || playing || asking || failed || !TRACKS.length) return;
  asking = true;
  if (!cur) { cur = slot(); load(cur, idx); }
  let p; try { p = cur.play(); } catch (e) { p = Promise.reject(e); }
  Promise.resolve(p).then(() => { asking = false; disarm(); if (muted) { cur.pause(); return; } begin(); }, err => {
    asking = false;
    if (err && err.name === 'NotAllowedError') return; // not a gesture the browser counts: stay armed, try the next one
    if (err && err.name === 'AbortError') return;
    fail();
  });
}
function fail() {
  failed = true; playing = false; disarm(); paint();
  if (muted) return;
  if (started) { sfx(true); return; }
  // the file could not play at all: the generated score is the music instead, from the next press
  const go = () => { removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true); if (!muted) { started = true; sfx(true); } };
  addEventListener('pointerdown', go, true); addEventListener('keydown', go, true);
}
function next(cross) {
  if (!TRACKS.length || !cur) return;
  const old = cur; old._xf = true; idx = (idx + 1) % TRACKS.length;
  const el = slot(); fades.delete(el); load(el, idx); cur = el;
  if (muted || document.hidden) { old.pause(); old._g = 0; return; }
  el._g = cross ? 0 : 1; const p = el.play();
  Promise.resolve(p).then(() => { if (cross) ramp(el, 1, XFADE); else wake(); show(); emit('music', { playing: true, track: TRACKS[idx] }); }, () => {});
  if (cross) ramp(old, 0, XFADE, true); else { old.pause(); old._g = 0; }
}
export function skip() { if (!playing) return false; next(true); return true; }

function onGesture(e) { if (e.target?.closest?.('#snd-toggle')) return; ask(); }
function arm() { if (armed || muted || playing) return; armed = true; GESTURES.forEach(g => addEventListener(g, onGesture, { capture: true, passive: true })); }
function disarm() { if (!armed) return; armed = false; GESTURES.forEach(g => removeEventListener(g, onGesture, { capture: true, passive: true })); }

export function setMuted(m) {
  muted = !!m; ss.set(KEY, muted ? '1' : '0');
  if (muted) {
    disarm();
    if (playing) { pool.forEach(el => { fades.delete(el); ramp(el, 0, 250, true); }); }
    playing = false; hide(); if (started || failed) sfx(false);
  } else if (failed) { started = true; sfx(true); }
  else ask(); // called from the ♪ press: a gesture every browser counts
  if (!muted && !playing && !failed) arm();
  paint();
  return muted;
}
export const toggle = () => setMuted(!muted);
export function nowPlaying() { const t = TRACKS[idx]; return { ...t, index: idx, count: TRACKS.length, muted, playing, failed, time: cur ? cur.currentTime : 0, duration: cur?.duration || 0 }; }

// the WebAudio cues duck the bed briefly
on('sfx', () => { if (playing) { duckUntil = performance.now() + 380; wake(); } });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { wasPlaying = playing; if (playing) pool.forEach(el => { if (!el.paused) el.pause(); }); }
  else if (wasPlaying && !muted) { wasPlaying = false; const el = cur; el._g = 0; el.play().then(() => ramp(el, 1, 800), () => { playing = false; arm(); paint(); }); }
});
btn?.addEventListener('click', toggle);
btn?.addEventListener('pointerenter', () => { if (playing) show(2500); });
btn?.addEventListener('focus', () => { if (playing) show(2500); });

paint();
arm();
window.__music = { nowPlaying, skip, setMuted, pool };
