// The Archive's oak shelf: spines (titles and colours as on the live shelf, Dec 2026) slide onto
// the plank, pull out under the pointer, and the "Where are you today?" chips light the guides that fit.
import { $, $$, state } from '../core.js';

const BOOKS = [
  { t: 'Hospital Survival Guide', bg: '#1f5a5a', ink: '#e8f1ee', f: 'care', h: 168 },
  { t: 'Family Pressure Protocol', bg: '#38231a', ink: '#e6b85e', f: 'care', h: 176 },
  { t: 'Career Identity Recovery', bg: '#c9a86a', ink: '#2b1d0c', f: 'pain', h: 172 },
  { t: 'Calm Home Blueprint', bg: '#ebe6dc', ink: '#3f372f', f: 'adhd', h: 164 },
  { t: 'Dopamine-Proof Money', bg: '#1f2a1c', ink: '#e6c07a', f: 'adhd', h: 178 },
  { t: 'Night Shift Hormone Reset', bg: '#1f2752', ink: '#e7def6', f: 'night', h: 174 },
  { t: 'Office Survival Guide', bg: '#3b3a37', ink: '#e8e4dc', f: 'pain', h: 166 },
];

export default function archive(ex, { gsap }) {
  const spines = $('#ar-spines', ex), hint = $('.ar-hint', ex);
  spines.innerHTML = BOOKS.map(b => `<button type="button" class="ar-spine" data-f="${b.f}" style="--sp:${b.bg};--sp-ink:${b.ink};height:${b.h}px" aria-label="${b.t}"><span>${b.t}</span></button>`).join('');
  const all = $$('.ar-spine', ex);
  all.forEach(s => s.addEventListener('click', () => { all.forEach(x => x.classList.toggle('pull', x === s && !s.classList.contains('pull'))); hint.textContent = s.classList.contains('pull') ? `${s.textContent.trim()}: short, practical, printable.` : 'Move along the shelf to pull a guide.'; }));
  $$('#ar-chips button', ex).forEach(c => c.addEventListener('click', () => {
    const on = c.getAttribute('aria-pressed') !== 'true';
    $$('#ar-chips button', ex).forEach(x => x.setAttribute('aria-pressed', String(x === c && on)));
    all.forEach(s => s.classList.toggle('dim', on && s.dataset.f !== c.dataset.f));
    if (gsap && on) gsap.fromTo(all.filter(s => s.dataset.f === c.dataset.f), { y: 0 }, { y: -10, duration: .25, yoyo: true, repeat: 1, ease: 'power2.out', clearProps: 'transform' });
  }));
  if (!gsap || state.tier === 0) { spines.classList.add('ready'); return; }
  const st = { trigger: '#ar-shelf', start: 'top 82%', once: true };
  gsap.timeline({ scrollTrigger: st, onComplete: () => spines.classList.add('ready') })
    .from('.ar-plank', { scaleX: 0, duration: 1, ease: 'expo.inOut' })
    .from(all, { y: -260, opacity: 0, rotate: () => gsap.utils.random(-25, 25), stagger: .07, duration: .9, ease: 'bounce.out', clearProps: 'transform' }, '-=.3')
    .from('.ar-cover', { y: -200, opacity: 0, rotateY: 60, stagger: .2, duration: 1, ease: 'back.out(1.3)' }, '-=.8');
  gsap.from($$('.ar-k, .ar-h, .ar-p, .ar-q, #ar-chips', ex), { y: 24, opacity: 0, stagger: .08, duration: 1, scrollTrigger: { trigger: ex.querySelector('.ar'), start: 'top 80%', once: true } });
}
