// Festive Greetings replica: the airmail envelope addresses itself, opens into the "Say Yes"
// card, and the No button refuses to be pressed (the real card's joke).
import { $, state, vibrate } from '../core.js';

export default function festive(ex, { gsap }) {
  const input = $('#fg-name', ex), envName = $('#fg-env-name', ex), cardName = $('#fg-card-name', ex), env = $('#fg-env', ex), card = $('#fg-card', ex), no = $('#fg-no', ex), yes = $('#fg-yes', ex), stage = $('#fg-stage', ex);
  const clean = v => (v || '').replace(/[<>]/g, '').trim().slice(0, 14) || 'Amara';
  const setName = v => { envName.textContent = clean(v); cardName.textContent = clean(v); };
  input.addEventListener('input', () => { setName(input.value); if (gsap) gsap.fromTo(envName, { y: 4 }, { y: 0, duration: .3, ease: 'back.out(3)' }); });
  let open = false;
  function openCard() {
    setName(input.value);
    if (!gsap || state.tier === 0) { card.style.opacity = 1; card.style.visibility = 'visible'; card.style.transform = 'none'; open = true; return; }
    const tl = gsap.timeline();
    if (!open) tl.to(env, { y: 90, rotate: -10, opacity: .0, duration: .7, ease: 'power3.in' }).to('.fg-env.back', { y: 60, opacity: 0, duration: .5 }, '<')
      .to(card, { autoAlpha: 1, y: 0, scale: 1, rotate: -1.5, duration: .9, ease: 'back.out(1.5)' }, '-=.25')
      .from(card.children, { y: 16, opacity: 0, stagger: .06, duration: .5 }, '-=.5');
    else tl.to(card, { autoAlpha: 0, y: '30%', duration: .5, ease: 'power2.in' }).to([env, '.fg-env.back'], { y: 0, rotate: (i) => i ? 3 : -6, opacity: 1, duration: .8, ease: 'back.out(1.4)' });
    open = !open;
    $('#fg-open', ex).textContent = open ? 'Back to the envelope' : 'Open their card';
  }
  $('#fg-open', ex).addEventListener('click', openCard);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); openCard(); } });
  // the No button runs away
  let dodges = 0;
  const dodge = e => {
    if (!open) return; e?.preventDefault?.(); dodges++;
    const x = 10 + Math.random() * 62, y = 12 + Math.random() * 70;
    no.style.left = x + '%'; no.style.top = y + '%';
    if (dodges === 6) no.textContent = 'Still no?';
    if (dodges === 10) { no.textContent = 'Fine. Yes.'; }
    vibrate(8);
  };
  no.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') dodge(e); });
  no.addEventListener('pointerdown', dodge);
  no.addEventListener('click', e => { e.preventDefault(); if (dodges >= 10) yes.click(); else dodge(e); });
  yes.addEventListener('click', () => {
    $('.fg-hint', ex).textContent = `${cardName.textContent} said yes. Merry Christmas.`;
    if (!gsap || state.tier === 0) return;
    const r = stage.getBoundingClientRect(), colors = ['#c8202b', '#f0b232', '#1d5a3a', '#16214a', '#ffffff'];
    for (let i = 0; i < (state.tier <= 1 ? 24 : 60); i++) {
      const p = document.createElement('i');
      Object.assign(p.style, { position: 'absolute', left: '50%', top: '55%', width: '7px', height: '11px', background: colors[i % 5], borderRadius: '2px', zIndex: 9, pointerEvents: 'none' });
      stage.append(p);
      gsap.to(p, { x: gsap.utils.random(-r.width * .5, r.width * .5), y: gsap.utils.random(-r.height * .6, r.height * .2), rotate: gsap.utils.random(-540, 540), duration: gsap.utils.random(.9, 1.6), ease: 'power3.out', onComplete: () => gsap.to(p, { y: '+=120', opacity: 0, duration: .9, ease: 'power1.in', onComplete: () => p.remove() }) });
    }
  });
  if (!gsap || state.tier === 0) return;
  gsap.from('.fg-h', { y: 40, opacity: 0, rotate: -3, duration: 1.1, scrollTrigger: { trigger: '.fg', start: 'top 80%', once: true } });
  gsap.from(['.fg-env.back', env], { y: -120, x: 80, rotate: 18, opacity: 0, stagger: .15, duration: 1.3, ease: 'back.out(1.2)', scrollTrigger: { trigger: stage, start: 'top 80%', once: true } });
  // the name writes itself, like the live hero (lean: it is simply there)
  if (state.tier >= 2) window.ScrollTrigger.create({ trigger: stage, start: 'top 70%', once: true, onEnter() {
    const target = 'Amara', o = { n: 0 }; envName.textContent = '';
    gsap.to(o, { n: target.length, duration: .9, delay: 1.2, ease: 'none', onUpdate: () => { if (!input.value) envName.textContent = target.slice(0, Math.round(o.n)); } });
  } });
  gsap.from('.fg-shot', { y: 60, opacity: 0, duration: 1.1, scrollTrigger: { trigger: '.fg-shot', start: 'top 90%', once: true } });
}
