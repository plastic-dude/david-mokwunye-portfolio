// Secrets (spoilers for David):
// 1 terminal  – backtick, ~, or the >_ button                 6 truename – long-press the DAVID logo
// 2 konami    – ↑↑↓↓←→←→BA, or swipe ↑↑↓↓←→←→ then tap twice   7 sudo     – type `sudo` in the terminal
// 3 human     – type "human" anywhere                          8 decode   – click the binary transmission (or `decode`)
// 4 eye       – stay idle for 40 seconds                       9 beans    – type "beans" anywhere
// 5 uranus    – click Uranus seven times
// 10 spell    – type jollof, uturu, action or cut anywhere (spells.js); ? opens the keyboard sheet, g+letter jumps
// 11 trailer  – type "action" (after the slate), `trailer` in the terminal, or #trailer: the site films itself
// 12 curl      – `curl` in the terminal (or curl david.txt from a real shell)
// 13 fight     – open a duel challenge link (#duel=…) and fight the same bot
// 14 slate     – hold the sky 3 s for the director's slate (wonder.js)
// 15 juice     – `999` (or `juice`) in the terminal: the dedication to Juice WRLD, in memory
// v4 (js/discover.js, js/mind.js, js/ex/monkeypost.js):
// 16 alienus   – ask the alien about Alienus: his real assistant answers instead
// 17 challenge – tell the alien "fight me": it takes you to the duel
// 18 nepa      – type "nepa" (or ask the alien): the lights go; type "up nepa" or tap to bring them back (Monkey Post)
// 19 foxtwo    – type "fox two" (or ask the alien): a Kestrel streaks across the page and pops flares (Meridian Aces)
// 20 ojoro     – call Ojoro! on the captain who shaved half a pace off the goal (Artefact 12, Monkey Post)
// v3 surprises (wonder.js, tier 2+ without reduced motion): smear frames on a fast fling; "twos" makes the
//   page animate on twos; the portrait's CMY plates slip with the pointer; luma-matte wipes and a film burn
//   between chapters; the bean anticipates, squashes and dodges fast clicks; your drawn human joins the
//   swarm; after midnight WAT the night shift; snow on Dec 24–26; a card on Sep 10; hold the sky 3 s for
//   the director's slate (every GSAP timeline on one scrubber).
// Also: #mothership (blueprint mode), "god", the console API window.alien (window.mokdavony kept as an alias), the 404 page, decode.html.
import { $, $$, state, secret, toast, vibrate, root, el } from './core.js';

const MESSAGE = 'I still wonder what humans look like';
const toBin = s => Array.from(s, ch => ch.charCodeAt(0).toString(2).padStart(8, '0')).join(' ');

let ctx = {};
export function initSecrets(c) {
  ctx = c;
  // typed words + konami
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let seq = [], typed = '', gWait = 0;
  const SPELLS = ['jollof', 'uturu', 'action', 'cut', 'twos'];
  addEventListener('keydown', e => {
    const t = e.target;
    const typing = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || t?.isContentEditable;
    if (!typing && (e.key === '`' || e.key === '~')) { e.preventDefault(); ctx.openTerminal(); return; }
    if (e.key === 'Escape' && !$('#human-mode').hidden) { humanMode(false); return; }
    if (e.key === 'Escape') import('./trailer.js').then(m => m.stop('Cut.'));
    seq.push(e.key.length === 1 ? e.key.toLowerCase() : e.key); seq = seq.slice(-10);
    if (KONAMI.every((k, i) => seq[i] === k)) { seq = []; abduct(); }
    if (typing || e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    // ? opens the keyboard sheet; g then a letter jumps to a chapter
    if (e.key === '?') { e.preventDefault(); import('./spells.js').then(m => m.keys()); return; }
    if (gWait && performance.now() - gWait < 1200) { gWait = 0; const k = e.key.toLowerCase(); import('./spells.js').then(m => m.jump(k)); }
    else if (e.key === 'g') gWait = performance.now();
    typed = (typed + e.key.toLowerCase()).slice(-12);
    if (typed.endsWith('human')) { typed = ''; humanMode(true); }
    else if (typed.endsWith('beans')) { typed = ''; beanParade(); }
    else if (typed.endsWith('god')) { typed = ''; toast('GOD-LEVEL: verified claims only, zero hallucinations, build must pass. (His own quality policy.)', 4500); }
    else { const w = SPELLS.find(x => typed.endsWith(x)); if (w) { typed = ''; import('./spells.js').then(m => m.cast(w)); } }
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
  const startLP = () => { lp = setTimeout(() => { lp = -1; name.textContent = name.dataset.true; vibrate(40); secret('truename'); toast('I\'m Alien. Humans may keep calling me David.'); }, 700); };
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
  window.alien = window.mokdavony = {
    help() { console.log('alien.abduct()  alien.human()  alien.beans()  alien.terminal()  alien.secrets()'); return '👽'; },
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
  const g = window.gsap;
  if (state.reducedMotion || !g) { toast('Abduction skipped: you asked for less motion. Consider yourself abducted.'); return; }
  const ufo = el('div', { class: 'ufo', 'aria-hidden': 'true' });
  ufo.innerHTML = '<svg viewBox="0 0 120 60" width="140" height="70"><ellipse cx="60" cy="38" rx="56" ry="14" fill="#1b2230" stroke="#9fe3dc"/><path d="M34 34 Q60 0 86 34Z" fill="#9fe3dc" opacity=".8"/><circle cx="30" cy="40" r="3" fill="#c6ff3d"/><circle cx="60" cy="44" r="3" fill="#c6ff3d"/><circle cx="90" cy="40" r="3" fill="#c6ff3d"/></svg>';
  const beam = el('div', { class: 'beam', 'aria-hidden': 'true' });
  document.body.append(beam, ufo);
  vibrate([60, 40, 60, 40, 200]);
  window.__void?.glitch?.(1);
  const vh = innerHeight, cx = innerWidth / 2;
  const victims = $$('h1 .ht-line, h2, .btn, .ex-bar, .ex-stage, .ex-note, .scan-card, .mini, .laws li, .also-card, .ch-no, .lede').filter(n => { const r = n.getBoundingClientRect(); return r.bottom > 0 && r.top < vh && r.height < vh * 1.2; }).slice(0, 14);
  toast('Hold still. This will not hurt much.');
  const tl = g.timeline({ onComplete() { beam.remove(); ufo.remove(); g.set(victims, { clearProps: 'transform,opacity' }); toast('Specimen returned. Slightly rearranged.'); } });
  tl.fromTo(ufo, { y: -120, rotate: -8 }, { y: 70, rotate: 0, duration: 1.1, ease: 'back.out(1.6)' })
    .to(ufo, { y: 60, rotate: 3, duration: .6, yoyo: true, repeat: 5, ease: 'sine.inOut' }, '>')
    .fromTo(beam, { opacity: 0, scaleX: .05 }, { opacity: 1, scaleX: 1, duration: .5, ease: 'expo.out', transformOrigin: '50% 0' }, 1)
    .to(victims, {
      x: i => { const r = victims[i].getBoundingClientRect(); return (cx - (r.left + r.width / 2)) * .8; },
      y: i => { const r = victims[i].getBoundingClientRect(); return -(r.top + r.height / 2) + 110; },
      rotate: () => g.utils.random(-40, 40), scale: .2, opacity: .6, duration: 1.4, ease: 'power3.in', stagger: .09 }, 1.3)
    .to(beam, { opacity: .3, duration: .4 }, '>-0.2')
    .to(victims, { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1, duration: 1.2, ease: 'bounce.out', stagger: { each: .06, from: 'random' } }, '>+0.4')
    .to(ufo, { y: -160, x: 300, duration: .9, ease: 'expo.in' }, '<+0.2')
    .to(beam, { opacity: 0, scaleX: 0, duration: .4 }, '<');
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
