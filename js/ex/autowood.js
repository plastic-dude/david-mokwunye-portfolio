// AutoWood Studio, in its own workshop-notes skin. The masthead drops onto the bench, the tape
// slaps on, the buddy waves; a live Fountain → shot list compiler; the Trend Exchange draws;
// the pipeline lights up as you scroll past it.
import { $, $$, state } from '../core.js';

const SAMPLE = `Title: First Contact

EXT. URANUS - NIGHT
[[SHOT: EWS, 14mm, slow push]]
A pale planet rolls on its side.

NARRATOR
Up here, nobody knows what humans look like.

[[SHOT: MCU, 50mm, bean at a laptop]]
NARRATOR
So I build them things, and I watch what they do with them.

INT. HOSTEL ROOM, UTURU - DAY
[[SHOT: CU, 85mm, rack focus to a phone]]
NARRATOR
A grading table. A laundry line. A fighter made of water.

[[SHOT: LS, 24mm, whip pan]]
NARRATOR
Every one of them is a question.`;
const WPS = 2.5; // calm narrator, words per second (estimate)

export function parseFountain(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const shots = []; let scene = '', cur = null, speaker = '', title = '';
  const push = () => { if (cur) shots.push(cur); };
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t) { speaker = ''; continue; }
    const tm = t.match(/^title:\s*(.+)$/i); if (tm) { title = tm[1]; continue; }
    if (/^(INT|EXT|INT\.\/EXT|I\/E)[.\s]/i.test(t)) { scene = t; continue; }
    const sm = t.match(/^\[\[\s*SHOT:\s*(.+?)\s*\]\]$/i);
    if (sm) { push(); const parts = sm[1].split(',').map(s => s.trim()); cur = { id: `S${String(shots.length + 1).padStart(2, '0')}`, scene, size: parts[0] || '', lens: parts.find(p => /mm$/i.test(p)) || '', note: parts.filter((p, j) => j > 0 && !/mm$/i.test(p)).join(', '), action: [], vo: [] }; continue; }
    if (/^[A-Z][A-Z0-9 .'()-]+$/.test(t) && lines[i + 1]?.trim()) { speaker = t; continue; }
    if (!cur) cur = { id: 'S01', scene, size: '?', lens: '', note: 'no [[SHOT]] note yet', action: [], vo: [] };
    if (speaker) cur.vo.push({ who: speaker, text: t }); else cur.action.push(t);
  }
  push();
  for (const s of shots) { s.words = s.vo.reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length, 0); s.est = +(s.words / WPS).toFixed(1); }
  return { title, shots };
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export default async function autowood(ex, { gsap, ST, idle }) {
  const ta = $('#aw-script', ex), out = $('#aw-shots', ex), ro = $('#aw-readout', ex);
  ta.value = SAMPLE;
  const cores = navigator.hardwareConcurrency || 2;
  let prevIds = '';
  function compile(animate) {
    const sl = parseFountain(ta.value);
    const words = sl.shots.reduce((n, s) => n + s.words, 0);
    out.innerHTML = sl.shots.map(s => {
      const warn = !s.lens || !s.vo.length;
      return `<article class="aw-shot${warn ? ' warn' : ''}"><header><b>${esc(s.id)}</b><span class="sz">${esc(s.size || '?')}</span>${s.lens ? `<span class="ln">${esc(s.lens)}</span>` : ''}<span class="t">~${s.est}s</span></header><p>${esc([s.note, s.vo.map(v => v.text).join(' ')].filter(Boolean).join(' · ') || s.action.join(' '))}</p>${warn ? `<p style="color:#b8483e">${!s.lens ? 'no lens chosen' : 'no narration: the picture must carry it'}</p>` : ''}</article>`;
    }).join('') || '<p class="aw-small">No shots yet. Add a line like [[SHOT: CU, 85mm, a note]].</p>';
    const budget = words < 150 ? `${words} words: a full AutoWood short is 150–170 words, so this is a sketch` : words > 170 ? `${words} words: over the 150–170 word budget` : `${words} words: inside the budget`;
    ro.innerHTML = `<b>${sl.shots.length} shots</b> · ${budget} · about ${(words / WPS).toFixed(0)} s of narration. His README puts Blender Cycles at ~11 s per 720p frame on 2 ARM cores; one still per shot on your ${cores} cores is roughly <b>${(sl.shots.length * 11 * 2 / cores).toFixed(0)} s</b> (linear guess).`;
    const ids = sl.shots.map(s => s.id).join();
    if (animate && gsap && ids !== prevIds) gsap.from(out.children, { y: 16, opacity: 0, rotate: () => gsap.utils.random(-3, 3), stagger: .05, duration: .6, ease: 'back.out(1.7)' });
    prevIds = ids;
  }
  let t; ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => compile(true), 220); });
  compile(false);
  if (!gsap || state.tier === 0) return;
  // the compiler is wired; the choreography waits for the next quiet moment (setup was the
  // worst single task on lean phones when it all ran at once)
  if (idle) await idle();

  // --- choreography ---
  const mast = $('.aw-mast', ex), tape = $('.aw-tape', ex), buddy = $('.aw-buddy', ex);
  const tl = gsap.timeline({ scrollTrigger: { trigger: mast, start: 'top 82%', once: true }, delay: .5 });
  tl.from(mast, { y: -90, rotate: -7, opacity: 0, duration: 1.1, ease: 'back.out(1.5)' })
    .from(tape, { scale: 1.8, rotate: -16, opacity: 0, duration: .32, ease: 'power4.in' }, '-=.35')
    .to(mast, { y: 3, duration: .08, yoyo: true, repeat: 1, ease: 'power1.inOut' })
    .from(buddy, { y: 40, opacity: 0, rotate: -12, duration: .8, ease: 'back.out(2.2)' }, '-=.2')
    .from('.aw-h1, .aw-sub', { y: 20, opacity: 0, stagger: .1, duration: .8 }, '<')
    .from($('.aw-date', ex), { clipPath: 'inset(0 100% 0 0)', duration: 1.1, ease: 'power2.inOut' }, '-=.3')
    .to($('.aw-wave', ex), { rotate: -28, duration: .18, yoyo: true, repeat: 5, ease: 'sine.inOut', transformOrigin: '76px 80px' }, '-=.8')
    .from($('.aw-sparks', ex), { opacity: 0, scale: 0, transformOrigin: '92px 66px', duration: .4, ease: 'back.out(3)' }, '<');
  // buddy keeps bobbing, eyes blink now and then
  const bob = gsap.to(buddy, { y: -6, rotate: 2, duration: 1.6, yoyo: true, repeat: -1, ease: 'sine.inOut', paused: true });
  const eyes = $('.aw-eyes', ex);
  const blink = gsap.to(eyes, { scaleY: .1, transformOrigin: '55px 42px', duration: .08, yoyo: true, repeat: 1, repeatDelay: 0, delay: 2, ease: 'none', paused: true, onComplete() { this.delay(2 + Math.random() * 3).restart(true); } });
  // loops only run while the masthead is on screen
  ST.create({ trigger: mast, start: 'top bottom', end: 'bottom top', onToggle: s => { if (s.isActive) { bob.play(); blink.play(); } else { bob.pause(); blink.pause(); } } });

  const sticky = $('.aw-sticky', ex);
  gsap.from(sticky, { y: -50, rotate: 9, opacity: 0, duration: 1, ease: 'elastic.out(1,.55)', scrollTrigger: { trigger: sticky, start: 'top 85%', once: true } });

  // papers dropped on a bench
  $$('.aw-sec', ex).forEach(sec => {
    const num = $('.num', sec);
    const cards = sec.querySelectorAll('.aw-card, .aw-monitor, .aw-paper, .aw-quote');
    const stl = gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top 80%', once: true } });
    stl.from(num, { clipPath: 'inset(0 100% 0 0)', duration: .7, ease: 'power2.inOut' })
      .from(sec.querySelector('.aw-sh h4'), { y: 20, opacity: 0, duration: .7 }, '<.1');
    if (cards.length) stl.from(cards, { y: 50, rotate: () => gsap.utils.random(-5, 5), opacity: 0, stagger: .08, duration: .9, ease: 'back.out(1.4)' }, '<.15');
  });
  // figures count up
  $$('.aw-figs b', ex).forEach(b => {
    const n = +b.dataset.count, o = { v: 0 };
    if (state.tier <= 1) { b.textContent = n; return; } // lean: no per-frame counting
    gsap.to(o, { v: n, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: b, start: 'top 88%', once: true }, onUpdate: () => { b.textContent = Math.round(o.v); } });
  });
  // ticker sparklines draw
  if (idle) await idle();
  const paths = $$('.awt-rows path', ex);
  // measure every path first, then write: interleaving the two forced a layout per sparkline
  const lens = paths.map(p => p.getTotalLength?.() || 120);
  paths.forEach((p, i) => { const L = lens[i]; p.style.strokeDasharray = p.classList.contains('dash') ? '2 3' : `${L}`; if (!p.classList.contains('dash')) p.style.strokeDashoffset = `${L}`; });
  gsap.to(paths.filter(p => !p.classList.contains('dash')), { strokeDashoffset: 0, duration: 1.4, stagger: .1, ease: 'power2.inOut', scrollTrigger: { trigger: '#aw-ticker', start: 'top 80%', once: true } });
  gsap.from($$('.awt-rows li', ex), { x: -20, opacity: 0, stagger: .06, duration: .7, scrollTrigger: { trigger: '#aw-ticker', start: 'top 80%', once: true } });

  // pipeline: each stage lights as the scroll passes it
  const steps = $$('.aw-pipe-track li', ex);
  if (state.tier <= 1) {
    // lean: the stages light in sequence once, instead of tracking scroll every frame
    gsap.to({}, { duration: steps.length * .18, scrollTrigger: { trigger: '#aw-pipe', start: 'top 75%', once: true },
      onStart() { steps.forEach((s, i) => setTimeout(() => s.classList.add('on'), 300 + i * 180)); } });
  } else ST.create({ trigger: '#aw-pipe', start: 'top 75%', end: 'bottom 45%', scrub: true, onUpdate(self) {
    const k = Math.round(self.progress * steps.length);
    steps.forEach((s, i) => s.classList.toggle('on', i < k));
  } });
  gsap.from(steps, { y: 30, opacity: 0, rotate: () => gsap.utils.random(-3, 3), stagger: .05, duration: .8, ease: 'back.out(1.6)', scrollTrigger: { trigger: '#aw-pipe', start: 'top 85%', once: true } });
}
