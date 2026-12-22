// Secrets (spoilers for David):
// 1 terminal  – backtick, ~, or the >_ button                 6 truename – long-press the DAVID logo
// 2 konami    – ↑↑↓↓←→←→BA, or swipe ↑↑↓↓←→←→ then tap twice   7 sudo     – type `sudo` in the terminal
// 3 human     – type "human" anywhere                          8 decode   – click the binary transmission (or `decode`)
// 4 eye       – stay idle for 40 seconds                       9 beans    – type "beans" anywhere
// 5 uranus    – click Uranus seven times
// Also: #mothership (blueprint mode), "god", the console API window.mokdavony, the 404 page.
import { $, $$, state, secret, toast, vibrate, root, el } from './core.js';

const MESSAGE = 'I still wonder what humans look like';
const toBin = s => Array.from(s, ch => ch.charCodeAt(0).toString(2).padStart(8, '0')).join(' ');

let ctx = {};
export function initSecrets(c) {
  ctx = c;
  // typed words + konami
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let seq = [], typed = '';
  addEventListener('keydown', e => {
    const t = e.target;
    const typing = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || t?.isContentEditable;
    if (!typing && (e.key === '`' || e.key === '~')) { e.preventDefault(); ctx.openTerminal(); return; }
    if (e.key === 'Escape' && !$('#human-mode').hidden) { humanMode(false); return; }
    seq.push(e.key.length === 1 ? e.key.toLowerCase() : e.key); seq = seq.slice(-10);
    if (KONAMI.every((k, i) => seq[i] === k)) { seq = []; abduct(); }
    if (typing || e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-12);
    if (typed.endsWith('human')) { typed = ''; humanMode(true); }
    else if (typed.endsWith('beans')) { typed = ''; beanParade(); }
    else if (typed.endsWith('god')) { typed = ''; toast('GOD-LEVEL: verified claims only, zero hallucinations, build must pass. (His own quality policy.)', 4500); }
  });

  // swipe konami for phones
  let sx = 0, sy = 0, swipes = [], taps = 0, tapT = 0;
  addEventListener('touchstart', e => { const p = e.touches[0]; sx = p.clientX; sy = p.clientY; }, { passive: true });
  addEventListener('touchend', e => {
    const p = e.changedTouches[0], dx = p.clientX - sx, dy = p.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) {
      if (swipes.join('') !== 'UUDDLRLR') return;
      taps++; clearTimeout(tapT); tapT = setTimeout(() => { taps = 0; }, 900);
      if (taps === 2) { swipes = []; taps = 0; abduct(); }
      return;
    }
    swipes.push(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
    swipes = swipes.slice(-8);
  }, { passive: true });

  // logo long-press → true name
  const logo = $('#logo'), name = logo?.querySelector('.mark-name');
  let lp = 0;
  const startLP = () => { lp = setTimeout(() => { lp = -1; name.textContent = name.dataset.true; vibrate(40); secret('truename'); toast('My true name is MOKDAVONY. Humans may keep calling me David.'); }, 700); };
  const endLP = e => { if (lp === -1) { e?.preventDefault?.(); } clearTimeout(lp); };
  logo?.addEventListener('pointerdown', startLP);
  logo?.addEventListener('pointerup', endLP); logo?.addEventListener('pointerleave', () => clearTimeout(lp));
  logo?.addEventListener('click', e => { if (lp === -1) { e.preventDefault(); lp = 0; } });
  logo?.addEventListener('contextmenu', e => e.preventDefault());

  // the transmission
  const tx = $('#transmission');
  if (tx) {
    tx.textContent = toBin(MESSAGE);
    tx.setAttribute('role', 'button'); tx.tabIndex = 0;
    const flip = () => { const dec = tx.dataset.dec !== '1'; tx.dataset.dec = dec ? '1' : '0'; tx.textContent = dec ? `“${MESSAGE}.” — decoded` : toBin(MESSAGE); if (dec) secret('decode'); };
    tx.addEventListener('click', flip); tx.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  }

  $('#hm-exit')?.addEventListener('click', () => humanMode(false));

  // console API
  window.mokdavony = {
    help() { console.log('mokdavony.abduct()  mokdavony.human()  mokdavony.beans()  mokdavony.terminal()  mokdavony.secrets()'); return '👽'; },
    abduct, human: () => humanMode(true), beans: beanParade, terminal: () => ctx.openTerminal(),
    secrets() { return JSON.parse(localStorage.getItem('mok:secrets') || '[]'); },
  };
}

export function humanMode(onOff) {
  const hm = $('#human-mode'); if (!hm) return;
  hm.hidden = !onOff;
  document.body.style.overflow = onOff ? 'hidden' : '';
  if (onOff) { secret('human'); $('#hm-exit')?.focus(); }
  else toast('Back in orbit. Never do that to me again.');
}

export function abduct() {
  secret('konami');
  if (state.reducedMotion) { toast('Abduction skipped: you asked for less motion. Consider yourself abducted.'); return; }
  const ufo = el('div', { class: 'ufo', 'aria-hidden': 'true' });
  ufo.innerHTML = '<svg viewBox="0 0 120 60" width="120" height="60"><ellipse cx="60" cy="38" rx="56" ry="14" fill="#1b2230" stroke="#9fe3dc"/><path d="M34 34 Q60 0 86 34Z" fill="#9fe3dc" opacity=".8"/><circle cx="30" cy="40" r="3" fill="#c6ff3d"/><circle cx="60" cy="44" r="3" fill="#c6ff3d"/><circle cx="90" cy="40" r="3" fill="#c6ff3d"/></svg>';
  const beam = el('div', { class: 'beam', 'aria-hidden': 'true' });
  document.body.append(beam, ufo);
  requestAnimationFrame(() => { ufo.classList.add('on'); setTimeout(() => beam.classList.add('on'), 400); });
  vibrate([60, 40, 60, 40, 200]);
  const vh = innerHeight;
  const victims = $$('h1, h2, .btn, .plaque, .specimen, .themes li, .mini, .toy, .laws li, .also-grid li').filter(n => { const r = n.getBoundingClientRect(); return r.bottom > 0 && r.top < vh; });
  victims.forEach((v, i) => { v.style.setProperty('--rot', `${(i % 2 ? -1 : 1) * (6 + (i * 13) % 20)}deg`); setTimeout(() => v.classList.add('abducted'), 700 + i * 90); });
  toast('Hold still. This will not hurt much.');
  setTimeout(() => {
    victims.forEach((v, i) => setTimeout(() => { v.classList.add('returning'); v.classList.remove('abducted'); }, i * 60));
    beam.classList.remove('on'); ufo.classList.remove('on');
    setTimeout(() => { beam.remove(); ufo.remove(); victims.forEach(v => v.classList.remove('returning')); toast('Specimen returned. Slightly rearranged.'); }, 1600);
  }, 3600 + victims.length * 90);
}

export function beanParade() {
  secret('beans');
  if (state.reducedMotion) { toast('The beans stand still, out of respect.'); return; }
  const wrap = el('div', { class: 'bean-parade', 'aria-hidden': 'true' });
  const colors = ['#9fe3dc', '#c6ff3d', '#e5aa42', '#e07a4f', '#4fb6ff'];
  for (let i = 0; i < 9; i++) {
    const s = document.createElement('span');
    s.style.setProperty('--c', colors[i % colors.length]);
    s.style.animationDuration = `${5 + (i % 3)}s`; s.style.animationDelay = `${i * 0.45}s`;
    wrap.append(s);
  }
  document.body.append(wrap);
  toast('Beans, not bodies. (Shotcraft house rule.)');
  setTimeout(() => wrap.remove(), 11000);
}
