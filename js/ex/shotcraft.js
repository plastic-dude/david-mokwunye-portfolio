// Shotcraft viewfinder: real lens maths on a real frame (a Coin Kit test plate).
// FOV from a 36 mm full-frame gate, camera distance solved for a medium shot, letterboxing
// for the chosen ratio, and a small rule-based frame critic modelled on Shotcraft's idea.
import { $, $$, state } from '../core.js';

const deg = r => r * 180 / Math.PI;
export function solve(f, ratio) {
  // gate dimension along the frame's long side is 36 mm; for vertical ratios the camera is turned
  const long = 36, short = ratio >= 1 ? 36 / ratio : 36 * ratio;
  const hGate = ratio >= 1 ? long : short, vGate = ratio >= 1 ? short : long;
  const hfov = 2 * Math.atan(hGate / 2 / f), vfov = 2 * Math.atan(vGate / 2 / f);
  const cover = 0.9; // a medium shot frames ~0.9 m of subject vertically
  const dist = cover / (2 * Math.tan(vfov / 2));
  return { hfov: deg(hfov), vfov: deg(vfov), dist };
}
function critic(f, ratio, angle, dist) {
  if (angle === 'dutch' && f >= 85) return ['REJECT', 'Dutch angle on a long lens reads as a mistake, not tension.'];
  if (f <= 18 && dist < 0.75) return ['REJECT', `A ${f} mm lens ${dist.toFixed(2)} m from a face bends it. Step back or go longer.`];
  if (ratio < 1 && f >= 135) return ['FLAG', 'Long lens in a vertical frame flattens the bean against the wall. Fine for comedy, say why.'];
  if (angle === 'worm' && f <= 28) return ['PASS', "Worm's-eye on a wide lens: the bean becomes a giant. Earned if the beat is a boast."];
  if (angle === 'high' && f >= 50) return ['PASS', 'High angle, longer lens: the subject feels small and watched. Good for a confession.'];
  if (ratio >= 2.3 && angle === 'eye') return ['PASS', 'Scope at eye level: cinematic but static. Give it a move or a reason.'];
  return ['PASS', 'Thirds respected, headroom fine. Nothing a good operator would refuse.'];
}

export default function shotcraft(ex, { gsap }) {
  const view = $('#sc-view', ex), plate = $('#sc-plate', ex), mask = $('#sc-mask', ex), hud = $('#sc-hud', ex), crit = $('#sc-critic', ex);
  const lens = $('#sc-lens', ex), lo = $('#sc-lens-o', ex), tc = $('#sc-tc', ex);
  const S = { f: 35, ratio: 1.778, angle: 'eye', blur: 0, z: 1 };
  const boxRatio = () => view.clientWidth / Math.max(1, view.clientHeight);
  const ang = { eye: { rx: 0, rz: 0, s: 1, y: 0 }, worm: { rx: -16, rz: 0, s: 1.12, y: 4 }, high: { rx: 16, rz: 0, s: 1.12, y: -4 }, dutch: { rx: 0, rz: 12, s: 1.28, y: 0 } };
  const quick = state.tier <= 1;
  function render(animate = true) {
    const a = ang[S.angle], zoom = (1 + (S.f - 14) / 186 * 2) * a.s * S.z;
    const props = { scale: zoom, rotateX: a.rx, rotate: a.rz, yPercent: a.y, transformPerspective: 700, filter: quick ? 'none' : `blur(${S.blur}px)` };
    if (gsap && animate && state.tier > 0) gsap.to(plate, { ...props, duration: .8, ease: 'expo.out', overwrite: 'auto' });
    else if (gsap) gsap.set(plate, props);
    else plate.style.transform = `perspective(700px) rotateX(${a.rx}deg) rotate(${a.rz}deg) scale(${zoom})`;
    const b = boxRatio(), r = S.ratio;
    if (r >= b) { mask.classList.remove('v'); mask.style.setProperty('--mt', `${(1 - b / r) / 2 * 100}%`); mask.style.setProperty('--ml', '0'); }
    else { mask.classList.add('v'); mask.style.setProperty('--ml', `${(1 - r / b) / 2 * 100}%`); mask.style.setProperty('--mt', '0'); }
    const s = solve(S.f, S.ratio);
    const rLabel = $$('#sc-ratios button', ex).find(x => +x.dataset.r === S.ratio)?.textContent || '';
    hud.textContent = `${S.f}mm · HFOV ${s.hfov.toFixed(1)}° · ${rLabel} · ${S.angle === 'eye' ? 'EYE LEVEL' : S.angle.toUpperCase()} · MS @ ${s.dist.toFixed(2)} m`;
    const [v, why] = critic(S.f, S.ratio, S.angle, s.dist);
    crit.innerHTML = `<b>Frame critic: ${v}.</b> ${why}`;
    crit.style.borderColor = v === 'REJECT' ? '#ff5a3c' : v === 'FLAG' ? '#e5aa42' : '#333';
    lo.textContent = `${S.f} mm`;
  }
  lens.addEventListener('input', () => { S.f = +lens.value; render(); });
  $$('#sc-ratios button', ex).forEach(b => b.addEventListener('click', () => { $$('#sc-ratios button', ex).forEach(x => x.setAttribute('aria-pressed', String(x === b))); S.ratio = +b.dataset.r; render(); }));
  $$('#sc-angles button', ex).forEach(b => b.addEventListener('click', () => { $$('#sc-angles button', ex).forEach(x => x.setAttribute('aria-pressed', String(x === b))); S.angle = b.dataset.a; render(); }));
  $('#sc-dolly', ex).addEventListener('click', () => {
    if (!gsap) return;
    // the lens lengthens while the camera pulls back: the subject holds its size, the world behind it swells
    const o = { f: 24 };
    gsap.timeline()
      .to(o, { f: 85, duration: 2.4, ease: 'sine.inOut', onUpdate: () => { S.f = Math.round(o.f); lens.value = S.f; const s = solve(S.f, S.ratio); hud.textContent = `DOLLY ZOOM · ${S.f}mm · camera ${s.dist.toFixed(2)} m · subject held at MS`; } })
      .fromTo(plate, { scale: 1.9 }, { scale: 1.15, duration: 2.4, ease: 'sine.inOut' }, 0)
      .call(() => render(false));
  });
  $('#sc-rack', ex).addEventListener('click', () => {
    if (!gsap) return;
    if (quick) { gsap.fromTo(plate, { opacity: .55 }, { opacity: 1, duration: 1.2 }); return; }
    gsap.fromTo(S, { blur: 6 }, { blur: 0, duration: 1.4, ease: 'power2.inOut', onUpdate: () => { plate.style.filter = `blur(${S.blur}px)`; } });
  });
  addEventListener('resize', () => render(false), { passive: true });
  render(false);
  // timecode at 24 fps while visible
  let fr = 0, live = false;
  new IntersectionObserver(es => { live = es[0].isIntersecting; }).observe(view);
  setInterval(() => { if (!live || document.hidden) return; fr += 6; const f = fr % 24, s = (fr / 24 | 0) % 60, m = (fr / 1440 | 0) % 60; tc.textContent = `00:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`; }, 250);
  if (gsap && state.tier > 0) {
    gsap.from(plate, { scale: 2.4, filter: quick ? 'none' : 'blur(8px)', duration: 2, ease: 'expo.out', scrollTrigger: { trigger: view, start: 'top 75%', once: true }, onComplete: () => render(false) });
    gsap.from($$('.sc-panel > *', ex), { x: 30, opacity: 0, stagger: .07, duration: .9, scrollTrigger: { trigger: view, start: 'top 75%', once: true } });
  }
}
