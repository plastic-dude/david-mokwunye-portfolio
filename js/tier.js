// Adaptive quality. Decide a render tier from what the vessel says about itself,
// then keep listening: if real frames come in slow, step down and say so.
//   0 static  · no WebGL, no scrubbed scenes (reduced motion, Save-Data, no WebGL)
//   1 lean    · TECNO-POP-class phones: few particles, sky at ~1/3 resolution, no blur/backdrop, short scrubs
//   2 standard· most phones and laptops
//   3 full    · desktop GPUs: more particles, higher sky resolution, grain, extra parallax
import { state, root, emit, store } from './core.js';

const LOW_GPU = /PowerVR|Rogue|GE8\d{3}|Mali-(4\d\d|T\d+|G3\d|G5[12]|G52|G57 MC1)|Adreno \(TM\) ([1-5]\d\d|6[01]\d)|SwiftShader|llvmpipe|Software|Intel\(R\) (HD|UHD) Graphics [1-6]\d\d\b/i;
const HIGH_GPU = /NVIDIA|GeForce|Radeon|RTX|Apple M\d|Apple GPU|Iris Xe|Arc|Adreno \(TM\) (7\d\d|8\d\d)|Mali-G(7\d|6[1-9]|7\d\d)/i;

export function gpuName() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl', { failIfMajorPerformanceCaveat: false }) || c.getContext('experimental-webgl');
    if (!gl) return { ok: false, name: 'no WebGL' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { ok: true, name: String(name || 'unknown GPU') };
  } catch { return { ok: false, name: 'no WebGL' }; }
}

export function decideTier() {
  const nav = navigator, cores = nav.hardwareConcurrency || 4, mem = nav.deviceMemory || 4;
  const g = gpuName(); state.gpu = g.name;
  const forced = new URLSearchParams(location.search).get('tier');
  let tier, why;
  if (forced !== null && /^[0-3]$/.test(forced)) { tier = +forced; why = 'forced by ?tier='; }
  else if (state.reducedMotion) { tier = 0; why = 'you asked for reduced motion'; }
  else if (state.saveData) { tier = 0; why = 'Save-Data is on'; }
  else if (!g.ok) { tier = 0; why = 'no WebGL on this vessel'; }
  else {
    let score = 0;
    score += cores >= 8 ? 2 : cores >= 6 ? 1 : cores <= 4 ? -1 : 0;
    score += mem >= 8 ? 1 : mem <= 3 ? -1 : 0;
    if (LOW_GPU.test(g.name)) score -= 2; else if (HIGH_GPU.test(g.name)) score += 2;
    if (state.touch && Math.max(screen.width, screen.height) * (devicePixelRatio || 1) > 2400 && score < 2) score -= 1; // many pixels, small GPU
    tier = score >= 3 ? 3 : score >= 0 ? 2 : 1;
    why = `${cores} cores${nav.deviceMemory ? `, ${mem} GB` : ''}, ${LOW_GPU.test(g.name) ? 'a lean GPU' : HIGH_GPU.test(g.name) ? 'a strong GPU' : 'a mid GPU'}`;
  }
  // A drop the governor made on an earlier visit sticks for this device.
  const learned = store.get('tierCap', null);
  if (learned !== null && learned < tier && forced === null) { tier = learned; why += '; capped after slow frames last visit'; }
  setTier(tier, why);
  return tier;
}

export function setTier(t, why) {
  state.tier = t; state.tierReason = why || state.tierReason;
  root.classList.remove('tier-0', 'tier-1', 'tier-2', 'tier-3');
  root.classList.add('tier-' + t);
  emit('tier', t);
}

// Frame governor: samples real frame times. Two slow windows in a row drop one tier.
export function startGovernor() {
  if (state.tier === 0) return;
  if (new URLSearchParams(location.search).has('hold')) return; // ?tier=N&hold pins a tier for testing
  let last = 0, n = 0, slow = 0, bad = 0, raf = 0, windows = 0, softened = false;
  const tick = now => {
    raf = requestAnimationFrame(tick);
    if (document.hidden) { last = 0; return; }
    if (last) { const dt = now - last; n++; if (dt > 26) slow++; }
    last = now;
    if (n >= 90) {
      windows++;
      const ratio = slow / n; n = 0; slow = 0;
      bad = ratio > 0.3 ? bad + 1 : 0;
      if (bad >= 2 && state.tier === 2 && !softened) {
        // first, keep the particles and draw the void at a lower pixel density; only if frames
        // are still slow after that does the whole tier step down
        softened = true; bad = 0; emit('soften');
      } else if (bad >= 2 && state.tier > 1) {
        setTier(state.tier - 1, `stepped down after slow frames (${Math.round(ratio * 100)}% over 26 ms)`);
        store.set('tierCap', state.tier); bad = 0;
      } else if (bad >= 3 && state.tier === 1) {
        emit('starve'); bad = 0; // tier 1 already: ask the void to shed load further
      }
      if (windows > 40) cancelAnimationFrame(raf); // ~1 min of watching is enough
    }
  };
  raf = requestAnimationFrame(tick);
}
