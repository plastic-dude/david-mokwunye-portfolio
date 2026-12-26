// v4 discoveries tied to David's projects (spoilers in js/secrets.js):
//   nepa   – Monkey Post's NEPA blackouts: type "nepa" and the page loses light; a generator bulb follows your
//            pointer; type "up nepa" (or tap, or wait) and the light comes back.
//   foxtwo – Meridian Aces: type "fox two" and an FA-37 Kestrel streaks across the page and pops flares.
// Both are also reachable by asking the alien (js/mind.js), so phones without keyboards can find them.
import { state, secret, toast, vibrate, emit } from './core.js';

let typed = '';
export function init() {
  addEventListener('keydown', e => {
    const t = e.target;
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t?.isContentEditable || e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    typed = (typed + e.key.toLowerCase()).replace(/\s+/g, '').slice(-10);
    if (typed.endsWith('upnepa')) { typed = ''; nepa(true); }
    else if (typed.endsWith('nepa')) { typed = ''; nepa(false); }
    else if (typed.endsWith('foxtwo') || typed.endsWith('fox2')) { typed = ''; foxtwo(); }
  });
}

let dark = null, darkT = 0;
export function nepa(up) {
  if (up) { restore(); return; }
  if (dark) return;
  dark = document.createElement('div'); dark.className = 'nepa'; dark.setAttribute('aria-hidden', 'true');
  document.body.append(dark);
  const move = e => { dark?.style.setProperty('--x', e.clientX + 'px'); dark?.style.setProperty('--y', e.clientY + 'px'); };
  addEventListener('pointermove', move, { passive: true });
  dark._off = () => removeEventListener('pointermove', move);
  // the grid flickers before it dies (not with reduced motion)
  if (state.reducedMotion) dark.classList.add('on');
  else { let k = 0; const fl = () => { if (!dark) return; dark.classList.toggle('on'); if (++k < 5) setTimeout(fl, 70 + Math.random() * 110); else dark.classList.add('on'); }; fl(); }
  emit('sfx', { k: 'sleep' }); vibrate([20, 60, 20]);
  toast('NEPA don take light. Type "up nepa", or tap anywhere, to bring it back.', 5000);
  setTimeout(() => addEventListener('pointerdown', restore, { once: true }), 400);
  darkT = setTimeout(restore, 9000);
}
function restore() {
  if (!dark) return;
  clearTimeout(darkT); dark._off?.();
  const d = dark; dark = null;
  d.classList.add('up');
  emit('sfx', { k: 'ok' }); vibrate(30);
  setTimeout(() => { d.classList.remove('on'); setTimeout(() => d.remove(), 400); }, state.reducedMotion ? 300 : 900);
  toast('UP NEPA! Light is back, stamina boost applied. (Monkey Post: night matches lose the grid; the generator bulbs stay on.)', 5200);
  secret('nepa');
}

const JET = '<svg viewBox="0 0 120 40" width="120" height="40" aria-hidden="true"><path d="M2 20 L38 16 L58 4 L66 4 L60 16 L96 17 L112 12 L118 13 L110 20 L118 27 L112 28 L96 23 L60 24 L66 36 L58 36 L38 24 Z" fill="#dfe8ee" stroke="#0b1420" stroke-width="1.2"/><path d="M96 17 L104 20 L96 23 Z" fill="#7dffb2"/><circle cx="2" cy="20" r="3" fill="#ffb347"/></svg>';
export function foxtwo() {
  secret('foxtwo'); emit('sfx', { k: 'takeoff' });
  if (state.reducedMotion || !window.gsap) { toast('FOX TWO. Kestrel on station. (Meridian Aces · Mission 1: First Light)', 4500); return; }
  const g = window.gsap, W = innerWidth, H = innerHeight;
  const jet = document.createElement('div'); jet.className = 'jet'; jet.innerHTML = JET; document.body.append(jet);
  const trail = document.createElement('div'); trail.className = 'jet-trail'; document.body.append(trail);
  // the nose leads (the SVG points right); a shallow climb from bottom left to top right, then a bank away
  const o = { t: 0 };
  const at = t => ({ x: -140 + (W + 280) * t, y: H * .78 - H * .55 * t * t + Math.sin(t * 6) * 14 });
  const flares = [];
  g.to(o, { t: 1, duration: state.tier <= 1 ? 1.4 : 2.1, ease: 'power1.in', onUpdate() {
    const p = at(o.t), q = at(Math.max(0, o.t - .02)), a = Math.atan2(p.y - q.y, p.x - q.x);
    jet.style.transform = `translate(${p.x - 60}px,${p.y - 20}px) rotate(${a}rad)`;
    const tx0 = at(Math.max(0, o.t - .28));
    const len = Math.hypot(p.x - tx0.x, p.y - tx0.y), ta = Math.atan2(p.y - tx0.y, p.x - tx0.x);
    trail.style.width = Math.max(0, len - 50) + 'px'; trail.style.transformOrigin = '0 50%'; trail.style.transform = `translate(${tx0.x}px,${tx0.y}px) rotate(${ta}rad)`;
    if (o.t > .45 && flares.length < 6 && Math.random() < .25) {
      const f = document.createElement('i'); f.className = 'flare'; document.body.append(f); flares.push(f);
      g.fromTo(f, { x: p.x - 50, y: p.y }, { x: p.x - 50 - 60 - Math.random() * 80, y: p.y + 120 + Math.random() * 160, opacity: 0, duration: 1.4, ease: 'power1.out', onComplete: () => f.remove() });
    }
  }, onComplete() { jet.remove(); g.to(trail, { opacity: 0, duration: .5, onComplete: () => trail.remove() }); } });
  window.__void?.glitch?.(.3);
  toast('FOX TWO. Kestrel on station, flares away. (Meridian Aces · Mission 1: First Light)', 4500);
}
