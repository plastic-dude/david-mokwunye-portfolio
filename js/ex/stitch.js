// Stitch & Scale grader, in the product's own skin. The engine is the additive grading rule
// from the EMLUX README on Craft Yarn Council body standards, rounded to the stitch repeat.
import { $, $$, state } from '../core.js';
import { grade, SIZES } from './grading-engine.js';

export default function stitch(ex, { gsap }) {
  const table = $('#ss-table', ex), g = $('#ss-gauge', ex), base = $('#ss-base', ex), fin = $('#ss-fin', ex), rep = $('#ss-rep', ex);
  let factor = .5, craft = 'knit', prev = null;
  // header + rows built once, then values tween
  table.innerHTML = `<div class="ss-tr"><span>Size</span><span>Finished chest</span><span style="text-align:right">cm</span><span style="text-align:right">${craft === 'knit' ? 'Stitches' : 'Stitches'}</span></div>` +
    SIZES.map(s => `<div class="ss-tr" data-s="${s}"><b>${s}</b><span class="ss-bar"><i></i></span><span class="ss-cm">–</span><span class="sts">–</span></div>`).join('');
  const rows = $$('.ss-tr[data-s]', table);
  function run(animate = true) {
    const gauge = Math.max(4, +g.value || 20), b = base.value, f = Math.max(40, +fin.value || 100), r = Math.max(1, +rep.value | 0);
    const width = factor === .5 ? f / 2 : f; // flat panel = front width
    const res = grade({ gauge, base: b, baseFinished: width, factor, repeat: r });
    const max = Math.max(...res.map(x => x.actual));
    res.forEach((x, i) => {
      const row = rows[i]; row.classList.toggle('base', x.size === b);
      const bar = row.querySelector(".ss-bar i"), cm = row.querySelector('.ss-cm'), st = row.querySelector('.sts');
      const target = { sts: x.sts, cm: x.actual, w: x.actual / max };
      const from = prev?.[i] || { sts: 0, cm: 0, w: 0 };
      if (gsap && animate && state.tier > 0) {
        const o = { ...from };
        gsap.to(o, { ...target, duration: .9, delay: i * .035, ease: 'expo.out', onUpdate: () => { st.textContent = Math.round(o.sts); cm.textContent = o.cm.toFixed(1); bar.style.transform = `scaleX(${o.w})`; } });
      } else { st.textContent = x.sts; cm.textContent = x.actual.toFixed(1); bar.style.transform = `scaleX(${target.w})`; }
    });
    prev = res.map(x => ({ sts: x.sts, cm: x.actual, w: x.actual / max }));
  }
  [g, base, fin, rep].forEach(n => n.addEventListener('input', () => run()));
  $$('[data-factor]', ex).forEach(b => b.addEventListener('click', () => { $$('[data-factor]', ex).forEach(x => x.setAttribute('aria-pressed', String(x === b))); factor = +b.dataset.factor; run(); }));
  $$('[data-craft]', ex).forEach(b => b.addEventListener('click', () => {
    $$('[data-craft]', ex).forEach(x => x.setAttribute('aria-pressed', String(x === b))); craft = b.dataset.craft;
    // crochet: a typical single-crochet gauge is lower; the rule stays the same
    if (craft === 'crochet' && +g.value === 20) { g.value = 16; } else if (craft === 'knit' && +g.value === 16) { g.value = 20; }
    run();
  }));
  if (!gsap || state.tier === 0) { run(false); return; }
  if (state.tier <= 1) { run(false); gsap.from(rows, { x: -16, opacity: 0, stagger: .04, duration: .6, scrollTrigger: { trigger: table, start: 'top 82%', once: true } }); }
  else {
  run(false); prev = prev.map(() => ({ sts: 0, cm: 0, w: 0 }));
  rows.forEach(r => { r.querySelector('.sts').textContent = '0'; r.querySelector(".ss-bar i").style.transform = 'scaleX(0)'; });
  gsap.timeline({ scrollTrigger: { trigger: table, start: 'top 82%', once: true } })
    .from(rows, { x: -16, opacity: 0, stagger: .04, duration: .6 })
    .add(() => run(true), .2);
  }
  const words = $$('.ss-h, .ss-hero-copy p', ex);
  gsap.from(words, { y: 30, opacity: 0, stagger: .1, duration: 1.1, scrollTrigger: { trigger: '.ss-hero', start: 'top 75%', once: true } });
  gsap.from($$('.ss-shots figure', ex), { y: 60, rotate: (i) => i ? 3 : -3, opacity: 0, stagger: .12, duration: 1.1, scrollTrigger: { trigger: '.ss-shots', start: 'top 85%', once: true } });
}
