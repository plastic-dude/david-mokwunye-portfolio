// The soundtrack, generated live: WebAudio only, zero audio files. Off until the ♪ press; that press
// creates the AudioContext, so nothing can play before a human asks. The choice lives in this tab's
// session only.
//  · Drums: a 16-step bar whose kicks and hats come from the commit pulse in wave-data.js (commits
//    per week over the last 16 weeks): a busy week kicks, a quiet one rests.
//  · Motifs: each chapter has its own scale and a five-note figure, played as you arrive.
//  · Cues: the audit chain cracks at a forgery, duel hits land on the 60 Hz frame grid, the brain
//    sighs when it sleeps, Skyrush climbs and whooshes, a sealed transmission rings.
import { $, on, toast } from './core.js';
import { PULSE, MISSION } from './wave-data.js';

let hinted = false, ctx = null, master = null, bus = null, noise = null, onNow = false, timer = 0, step = 0, nextT = 0, chapter = 'top', io = null;
const BPM = 92, SPB = 60 / BPM / 4; // seconds per sixteenth

// the pattern: 16 weekly commit counts → kick where a week beats the median, hats by density
const weeks = (PULSE?.weeks?.length === 16 ? PULSE.weeks : (() => { const m = new Map(); MISSION.forEach(r => m.set(r.day.slice(0, 7), (m.get(r.day.slice(0, 7)) || 0) + 1)); const v = [...m.values()]; return Array.from({ length: 16 }, (_, i) => v[i % v.length]); })());
const med = [...weeks].sort((a, b) => a - b)[8] || 1, peak = Math.max(1, ...weeks);
const KICK = weeks.map((w, i) => i === 0 || w > med), HAT = weeks.map(w => w / peak), SNARE = weeks.map((_, i) => i === 4 || i === 12);

// chapter → [root midi, scale steps, motif as scale degrees]
const MOTIF = {
  top: [50, [0, 3, 5, 7, 10], [0, 2, 4, 3, 1]], specimen: [50, [0, 3, 5, 7, 10], [4, 3, 2, 0, 1]],
  film: [45, [0, 2, 3, 7, 8], [0, 1, 2, 4, 2]], arena: [52, [0, 3, 5, 6, 7], [0, 2, 3, 4, 0]],
  exact: [48, [0, 2, 4, 7, 9], [0, 2, 1, 3, 4]], uturu: [53, [0, 2, 4, 7, 9], [2, 3, 4, 2, 0]],
  hive: [47, [0, 2, 3, 7, 10], [0, 0, 2, 3, 4]], galaxy: [55, [0, 4, 7, 11, 14], [0, 1, 2, 3, 4]],
  law: [43, [0, 3, 5, 7, 10], [0, 3, 0, 3, 4]], human: [57, [0, 2, 5, 7, 9], [4, 2, 0, 1, 3]],
  contact: [50, [0, 4, 7, 9, 12], [0, 1, 2, 3, 4]], credits: [45, [0, 4, 7, 11, 14], [4, 3, 2, 1, 0]],
};
const hz = m => 440 * 2 ** ((m - 69) / 12);

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  master = ctx.createGain(); master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
  master.connect(comp).connect(ctx.destination);
  bus = ctx.createGain(); bus.gain.value = .9; bus.connect(master);
  // a simple feedback delay, the space around everything
  const d = ctx.createDelay(1); d.delayTime.value = SPB * 3; const fb = ctx.createGain(); fb.gain.value = .28; const lp = ctx.createBiquadFilter(); lp.frequency.value = 2400;
  bus.connect(d); d.connect(lp).connect(fb).connect(d); const wet = ctx.createGain(); wet.gain.value = .22; lp.connect(wet).connect(master);
  // one second of white noise, made here, for hats, snares and whooshes
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const ch = noise.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  document.addEventListener('visibilitychange', () => { if (!onNow) return; document.hidden ? ctx.suspend() : ctx.resume(); });
  on('sfx', cue);
}
const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function tone(f, t, dur, type = 'sine', vol = .1, to = bus) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); env(g, t, .008, vol, dur); o.connect(g).connect(to); o.start(t); o.stop(t + dur + .05); return o; }
function hiss(t, dur, vol, freq = 8000, type = 'highpass', q = .7) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q; env(g, t, .002, vol, dur); s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * .5); s.stop(t + dur + .05); return f; }
function kick(t) { const o = tone(120, t, .28, 'sine', .5); o.frequency.exponentialRampToValueAtTime(42, t + .2); }

function schedule() {
  while (nextT < ctx.currentTime + .12) {
    const i = step % 16, t = nextT;
    if (KICK[i]) kick(t);
    if (SNARE[i]) { hiss(t, .14, .12, 1800, 'bandpass', .9); tone(190, t, .08, 'triangle', .05); }
    if (HAT[i] > .12 || i % 2 === 0) hiss(t, .03 + HAT[i] * .03, .025 + HAT[i] * .04, 9000);
    // the chapter's motif: one note every other step in the first half of every second bar
    const [root, scale, fig] = MOTIF[chapter] || MOTIF.top, bar = Math.floor(step / 16);
    if (bar % 2 === 0 && i % 2 === 0 && i < 10) { const deg = fig[i / 2]; tone(hz(root + 12 + scale[deg % scale.length]), t, .32, 'triangle', .05); }
    if (i === 0) { tone(hz(root - 12), t, SPB * 15, 'sine', .07); tone(hz(root + scale[2]), t, SPB * 15, 'sine', .025); }
    step++; nextT += SPB;
  }
}
function cue({ k, f, bad } = {}) {
  if (!onNow || !ctx) return;
  const t = ctx.currentTime + .01;
  if (k === 'hit') {
    // land on the duel's own 60 Hz grid: the next whole frame boundary of the bout's clock
    const at = Math.ceil((ctx.currentTime + .005) * 60) / 60;
    tone(160 + (f % 7) * 12, at, .07, 'square', .05); hiss(at, .05, .08, 3000, 'bandpass', 1.2);
  } else if (k === 'crack') { const fl = hiss(t, .35, .22, 2600, 'bandpass', 3); fl.frequency.exponentialRampToValueAtTime(300, t + .3); tone(90, t, .3, 'sawtooth', .06); }
  else if (k === 'tick') tone(bad ? 220 : 880, t, .05, 'sine', bad ? .04 : .03);
  else if (k === 'ok') { tone(hz(76), t, .3, 'sine', .05); tone(hz(83), t + .09, .4, 'sine', .045); }
  else if (k === 'recall') tone(hz(81), t, .5, 'sine', .035);
  else if (k === 'sleep') { const o = tone(hz(64), t, 1.2, 'sine', .04); o.frequency.exponentialRampToValueAtTime(hz(52), t + 1.1); }
  else if (k === 'seal') [0, 4, 7, 12].forEach((s, i) => tone(hz(74 + s), t + i * .07, .8, 'sine', .04));
  else if (k === 'takeoff') { const o = tone(110, t, 2.4, 'sawtooth', .025); o.frequency.exponentialRampToValueAtTime(440, t + 2.3); }
  else if (k === 'crash') { const fl = hiss(t, .9, .14, 5000, 'bandpass', 1); fl.frequency.exponentialRampToValueAtTime(200, t + .8); }
  else if (k === 'slate') { hiss(t, .05, .2, 2500, 'bandpass', 1.5); tone(1200, t, .03, 'square', .03); }
}
function watchChapters() {
  if (io) return;
  io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) chapter = e.target.id; }), { rootMargin: '-45% 0px -45% 0px' });
  document.querySelectorAll('#top, #specimen, main > .chapter').forEach(n => io.observe(n));
}

export const isOn = () => onNow;
export async function toggle(force) {
  const want = typeof force === 'boolean' ? force : !onNow;
  if (want && !ctx) build();
  if (!ctx) return;
  onNow = want;
  try { sessionStorage.setItem('mok:snd', want ? '1' : '0'); } catch { /* private mode */ }
  $('#snd-toggle')?.setAttribute('aria-pressed', String(want));
  if (want) {
    await ctx.resume(); watchChapters();
    master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(.32, ctx.currentTime, .4);
    nextT = ctx.currentTime + .08; clearInterval(timer); timer = setInterval(schedule, 25);
    if (!hinted) { hinted = true; toast('Soundtrack on. The drums are his commit history, week by week. Every sound is made live; there are no audio files.', 4200); }
  } else {
    master.gain.setTargetAtTime(0, ctx.currentTime, .15);
    clearInterval(timer); setTimeout(() => { if (!onNow) ctx.suspend(); }, 600);
  }
}
