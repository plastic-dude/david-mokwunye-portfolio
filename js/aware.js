// AiAware, running on the visitor: the page reads its own vessel and adapts. Nothing is sent anywhere.
import { $, $$, state, store, setLowPower, lagosNow, root, secret, toast, on, onScroll } from './core.js';

export const vessel = { battery: null, charging: null, specimen: 0, visits: 0, report: null, scrollSpeed: 0 };

function specimenNumber() {
  let n = store.get('specimen', 0);
  if (!n) { n = 1000 + Math.floor(Math.random() * 8999); store.set('specimen', n); }
  return n;
}

function vesselName() {
  const ua = navigator.userAgent;
  const kind = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : /Mac/i.test(ua) ? 'Mac' : /Win/i.test(ua) ? 'Windows' : /Linux/i.test(ua) ? 'Linux' : 'unknown';
  const form = state.touch ? 'touch' : 'pointer';
  return `${kind} · ${form} · ${screen.width}×${screen.height}`;
}

function lagosStatus(h) {
  if (h >= 0 && h < 6) return 'David is probably asleep, or rendering';
  if (h < 8) return 'morning in Uturu';
  if (h < 16) return 'class hours in Uturu';
  if (h < 20) return 'evening in Uturu';
  return 'night shift in Uturu';
}

export function initAware() {
  vessel.specimen = specimenNumber();
  const visits = store.get('visits', 0) + 1; store.set('visits', visits); vessel.visits = visits;
  const lastSeen = store.get('lastSeen', 0); store.set('lastSeen', Date.now());
  $('#spec-no').textContent = '#' + String(vessel.specimen).padStart(4, '0');
  const hs = $('#hero-spec'); if (hs) hs.textContent = 'specimen #' + String(vessel.specimen).padStart(4, '0');
  const gpu = $('#r-gpu'); if (gpu) gpu.textContent = (state.gpu || 'hidden').replace(/^ANGLE \((.*)\)$/, '$1').replace(/, (OpenGL|Vulkan|Direct3D).*$/i, '').slice(0, 48);
  const tierLine = () => { const t = $('#r-tier'); if (t) t.textContent = `${state.tier}/3 · ${['still', 'lean', 'standard', 'full'][state.tier]} (${state.tierReason})`; };
  tierLine(); on('tier', tierLine);
  $('#r-vessel').textContent = vesselName();
  const cores = navigator.hardwareConcurrency, mem = navigator.deviceMemory;
  $('#r-cores').textContent = cores ? `${cores}${mem ? ` · ${mem} GB` : ''}` : 'hidden';
  const c = navigator.connection;
  $('#r-net').textContent = c ? `${c.effectiveType || '?'}${c.saveData ? ' · save-data' : ''}${navigator.onLine ? '' : ' · offline'}` : (navigator.onLine ? 'online' : 'offline');
  $('#r-motion').textContent = state.reducedMotion ? 'reduced, respected' : 'full';
  $('#r-visits').textContent = visits === 1 ? 'first contact' : `${visits}${lastSeen ? ` · last ${ago(lastSeen)}` : ''}`;

  const tick = () => {
    const d = new Date();
    $('#r-time').textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const L = lagosNow();
    const myOff = -d.getTimezoneOffset() / 60, diff = myOff - 1;
    $('#r-lagos').textContent = `${L.text}${diff ? ` (${-diff > 0 ? '+' : ''}${-diff}h)` : ''}`;
    $('#r-lagos').title = lagosStatus(L.h);
  };
  tick(); setInterval(tick, 20000);

  if (visits > 1) setTimeout(() => toast(`Specimen #${vessel.specimen} returns. Visit ${visits}. I kept your notes.`), 1800);

  // battery: the AiAware headline trick
  if (navigator.getBattery) {
    navigator.getBattery().then(b => {
      const upd = () => {
        vessel.battery = Math.round(b.level * 100); vessel.charging = b.charging;
        $('#r-batt').textContent = `${vessel.battery}%${b.charging ? ' · charging' : ''}`;
        if (!b.charging && b.level <= 0.2 && !state.lowPower && !store.get('lpManual', false)) {
          setLowPower(true, 'battery');
          note(`Your battery is at ${vessel.battery}%. I switched off my stars to save it.`);
        }
      };
      upd(); b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd);
    }).catch(() => { $('#r-batt').textContent = 'hidden'; });
  } else $('#r-batt').textContent = 'hidden by your browser';

  if (state.saveData) { setLowPower(true, 'save-data'); note('Save-Data is on. Running still: no WebGL, no autoplaying video.'); }
  else if (state.reducedMotion) note('You asked for less motion. The sky is still and nothing moves unless you move it.');
  else if (state.tier === 1) note('Lean vessel detected. Fewer particles, the sky at a third of the resolution, background at 30 fps. Scrolling stays at full speed.');
  else if (state.tier === 0) note('Running still: no WebGL scenes, every artefact fully readable.');
  on('tier', t => { if (t === 1) note('Your frames came in slow, so I stepped down to the lean tier. You should feel it get smoother.'); });

  addEventListener('online', () => toast('Signal restored.'));
  addEventListener('offline', () => toast('Signal lost. Everything here still works offline.'));

  // self-report + verification against behaviour (the AiAware verification layer)
  let lastY = scrollY, lastT = performance.now(), speeds = [];
  onScroll(y => {
    const now = performance.now(), dy = Math.abs(y - lastY), dt = now - lastT;
    if (dt > 60) { speeds.push(dy / dt); if (speeds.length > 30) speeds.shift(); lastY = y; lastT = now; vessel.scrollSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length; }
  });

  $$('[data-report]').forEach(btn => btn.addEventListener('click', () => {
    $$('[data-report]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    const r = btn.dataset.report; vessel.report = r;
    const sp = vessel.scrollSpeed, seconds = Math.round(performance.now() / 1000);
    let conf, why;
    if (r === 'rushed') { conf = sp > 1.2 || seconds < 20 ? 0.9 : 0.55; why = seconds < 20 ? `you said it within ${seconds}s` : `scroll speed ${sp.toFixed(1)} px/ms`; }
    else if (r === 'curious') { conf = seconds > 30 ? 0.85 : 0.6; why = `${seconds}s on page`; }
    else { conf = sp < 0.8 ? 0.8 : 0.5; why = `scroll speed ${sp.toFixed(1)} px/ms`; }
    $('#verdict').textContent = `Report received: “${btn.textContent.toLowerCase()}”. Verified with confidence ${conf.toFixed(2)} (${why}).`;
    if (r === 'rushed') setTimeout(() => rush(true), 700);
  }));
  $('#rush-btn')?.addEventListener('click', () => rush(true));
  $('#tldr-close')?.addEventListener('click', () => rush(false));

  // tab awareness
  const title = document.title;
  document.addEventListener('visibilitychange', () => {
    document.title = document.hidden ? '👽 come back, specimen' : title;
  });

  initEye();
}

function note(t) { const n = $('#spec-note'); if (n) n.textContent = t; }
function ago(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 90) return 'just now'; if (s < 3600) return `${Math.round(s / 60)} min ago`; if (s < 86400) return `${Math.round(s / 3600)} h ago`; return `${Math.round(s / 86400)} d ago`;
}

export function rush(onOff) {
  root.classList.toggle('rush', onOff);
  const t = $('#tldr'); t.hidden = !onOff;
  if (onOff) { scrollTo({ top: 0 }); t.querySelector('h2')?.focus?.(); toast('Rush mode: everything on one screen.'); }
  else { location.hash = '#film'; }
}

function initEye() {
  const eye = $('#eye'), pupil = eye?.querySelector('.eye-pupil');
  if (!eye) return;
  let idleT = 0, open = false;
  const IDLE = 40000;
  const close = () => { if (open) { eye.classList.remove('open'); open = false; } };
  const arm = () => { clearTimeout(idleT); idleT = setTimeout(() => {
    if (document.hidden || root.classList.contains('rush')) return arm();
    eye.classList.add('open'); open = true; secret('eye');
    toast('Still there, specimen? I can see you.');
  }, IDLE); };
  const move = e => {
    if (open && pupil && e.clientX != null) {
      const r = eye.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const a = Math.atan2(e.clientY - cy, e.clientX - cx), d = Math.min(1, Math.hypot(e.clientX - cx, e.clientY - cy) / 300);
      pupil.style.transform = `translate(${Math.cos(a) * 44 * d}px, ${Math.sin(a) * 18 * d}px)`;
      clearTimeout(close.t); close.t = setTimeout(close, 2600);
    }
    arm();
  };
  ['pointermove', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, move, { passive: true }));
  let armT = 0; onScroll(() => { const n = performance.now(); if (n - armT > 1000) { armT = n; arm(); } });
  arm();
}
