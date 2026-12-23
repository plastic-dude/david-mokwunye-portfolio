// GOLIATH's brain as a working toy. The rules are the README's: working memory shows at most seven
// chunks ranked by weight × recency; "sleep" at 03:00 Lagos consolidates the day into long-term
// memory (episodic, semantic, procedural); salience comes from emotional tagging, recall frequency and
// recency; recall strengthens a memory at most once per 6 h; below 0.22 a memory leaves automatic
// recall but stays searchable; nothing is deleted. The entries are synthetic and the decay curve is
// an illustration, not Goliath's code.
import { el, state, vibrate, emit } from '../core.js';

const FADE = 0.22, SPACING = 6;
const SEED = [
  ['Paid 3500 for transport', 'money', .5, .1],
  ['Paid 1200 for jollof', 'meal', .45, .35],
  ['CSC 301 assignment due tomorrow 4pm', 'reminder', .9, .3],
  ['Met Dr Okafor after the lecture', 'event', .55, .2],
  ['Saved matric number to the vault', 'fact', .6, 0],
  ['Slept at 11:55pm', 'sleep', .4, 0],
  ['Rated yesterday 4 of 5: "good, tiring"', 'rating', .5, .6],
  ['Campus Market: 2 orders unpaid', 'business', .8, .2],
  ['Exam radar: MTH 201 in 9 days', 'exam', .85, .45],
];
const KIND = { money: 'episodic', meal: 'episodic', reminder: 'episodic', event: 'episodic', fact: 'semantic', sleep: 'episodic', rating: 'episodic', business: 'episodic', exam: 'semantic', note: 'episodic', habit: 'procedural' };
const ICON = { money: '₦', meal: '◒', reminder: '◷', event: '◎', fact: '▣', sleep: '☾', rating: '★', business: '▤', exam: '✎', note: '✐', habit: '↻' };

function classify(text) {
  const t = text.toLowerCase();
  const kind = /\b(paid|spent|₦|naira)\b|\d{3,}/.test(t) && /(paid|spent|for)/.test(t) ? (/(jollof|rice|food|lunch|dinner|suya|meal)/.test(t) ? 'meal' : 'money')
    : /remind|due|submit|deadline/.test(t) ? 'reminder' : /slept|sleep|nap/.test(t) ? 'sleep' : /exam|test|quiz/.test(t) ? 'exam' : 'note';
  const emo = /(love|hate|amazing|terrible|awful|great|angry|scared|!)/.test(t) ? .75 : .15;
  const weight = { reminder: .85, exam: .85, money: .5, meal: .45, sleep: .4, note: .4 }[kind];
  return { kind, emo, weight };
}

export default function brain(node) {
  const anim = state.tier > 0 && !state.reducedMotion && !!Element.prototype.animate;
  let now = 18, id = 0, day = [], lt = [], log = '';
  const mk = (text, kind, weight, emo, born = now) => ({ id: ++id, text, kind, weight, emo, born, recalls: 0, last: -99, sal: 0 });
  SEED.forEach(([t, k, w, e], i) => day.push(mk(t, k, w, e, now - 9 + i)));

  const clock = el('b', { class: 'br-clock' });
  const plus = el('button', { class: 'tbtn', type: 'button', text: '+6 hours' });
  const sleep = el('button', { class: 'tbtn hot', type: 'button', text: 'Sleep · consolidate at 03:00' });
  const cap = el('input', { type: 'text', placeholder: 'paid 800 for keke', 'aria-label': 'Capture a line into memory', maxlength: '80', autocomplete: 'off', spellcheck: 'false' });
  const capForm = el('form', { class: 'br-cap' }, el('span', { class: 'br-bars', 'aria-hidden': 'true', text: '|||' }), cap, el('button', { class: 'tbtn', type: 'submit', text: 'Capture' }));
  const q = el('input', { type: 'search', placeholder: 'search everything, faded too', 'aria-label': 'Search all memories', autocomplete: 'off', spellcheck: 'false' });
  const wm = el('ol', { class: 'br-wm', 'aria-label': 'Working memory, seven chunks at most' });
  const wait = el('ul', { class: 'br-wait', 'aria-label': 'Outside working memory' });
  const cols = { episodic: el('ul', { class: 'br-col' }), semantic: el('ul', { class: 'br-col' }), procedural: el('ul', { class: 'br-col' }) };
  const status = el('p', { class: 'ch-status br-status', role: 'status', 'aria-live': 'polite' });
  node.append(
    el('div', { class: 'bench-ui br-top' }, el('span', { class: 'br-now' }, 'Uturu time ', clock), plus, sleep),
    capForm,
    el('div', { class: 'br-grid' },
      el('section', { class: 'br-sec' }, el('h4', { text: 'Working memory · top 7 by weight × recency' }), wm, wait),
      el('section', { class: 'br-sec' }, el('h4', { text: 'Long-term' }), q,
        el('div', { class: 'br-lt' }, ...Object.entries(cols).map(([k, ul]) => el('div', {}, el('h5', { text: k }), ul))))),
    status);

  const recency = m => Math.exp(-(now - m.born) / 12);
  const score = m => m.weight * recency(m);
  const fmt = h => { const d = Math.floor(h / 24) + 1, hh = ((h % 24) + 24) % 24; return `Day ${d} · ${String(Math.floor(hh)).padStart(2, '0')}:00`; };

  function flip(fn) {
    if (!anim) { fn(); return; }
    const before = new Map(); node.querySelectorAll('[data-id]').forEach(n => before.set(n.dataset.id, n.getBoundingClientRect()));
    fn();
    node.querySelectorAll('[data-id]').forEach(n => {
      const b = before.get(n.dataset.id); const a = n.getBoundingClientRect();
      if (!b) { n.animate([{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); return; }
      const dx = b.left - a.left, dy = b.top - a.top; if (Math.abs(dx) + Math.abs(dy) < 1) return;
      n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }
  function card(m, where) {
    const faded = where === 'lt' && m.sal < FADE;
    const val = where === 'lt' ? m.sal : score(m);
    const li = el(where === 'lt' ? 'li' : 'li', { class: `br-m${faded ? ' faded' : ''}`, 'data-id': String(m.id) },
      el('span', { class: 'br-ic', 'aria-hidden': 'true', text: ICON[m.kind] || '·' }),
      el('span', { class: 'br-t', text: m.text }),
      el('span', { class: 'br-v', text: (where === 'lt' ? 'sal ' : '') + val.toFixed(2) }),
      el('i', { class: 'br-bar', style: `--v:${Math.min(1, val).toFixed(3)}` }));
    if (where === 'lt') {
      li.tabIndex = 0; li.setAttribute('role', 'button');
      li.setAttribute('aria-label', `${m.text}. Salience ${m.sal.toFixed(2)}${faded ? ', faded from automatic recall' : ''}. Press to recall.`);
      const go = () => recall(m, li);
      li.addEventListener('click', go); li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    }
    return li;
  }
  function render() {
    clock.textContent = fmt(now);
    const ranked = [...day].sort((a, b) => score(b) - score(a));
    wm.replaceChildren(...ranked.slice(0, 7).map(m => card(m, 'wm')));
    wait.replaceChildren(...ranked.slice(7).map(m => card(m, 'wait')));
    wait.hidden = ranked.length <= 7;
    const term = q.value.trim().toLowerCase();
    Object.entries(cols).forEach(([k, ul]) => {
      const list = lt.filter(m => KIND[m.kind] === k).sort((a, b) => b.sal - a.sal);
      ul.replaceChildren(...(list.length ? list.map(m => { const c = card(m, 'lt'); if (term && m.text.toLowerCase().includes(term)) c.classList.add('hit'); return c; }) : [el('li', { class: 'br-empty', text: lt.length ? '—' : 'empty until the first sleep' })]));
    });
  }
  function recall(m, li) {
    const ago = now - m.last;
    if (ago < SPACING) { status.textContent = `Recalled ${ago} h ago. Recall is spaced: no strengthening until ${SPACING} h have passed.`; li.classList.remove('nudge'); void li.offsetWidth; li.classList.add('nudge'); return; }
    const was = m.sal; m.sal = Math.min(1, m.sal + .22 + .08 * m.emo); m.recalls++; m.last = now;
    emit('sfx', { k: 'recall' });
    status.textContent = `"${m.text}" recalled: salience ${was.toFixed(2)} → ${m.sal.toFixed(2)}${was < FADE && m.sal >= FADE ? '. Back in automatic recall.' : '.'}`;
    vibrate(8); flip(render);
  }
  function advance(h) {
    now += h;
    // illustrative fade: a memory recalled more often fades more slowly
    lt.forEach(m => { m.sal *= Math.exp(-h / (40 + 30 * m.recalls)); });
  }
  plus.addEventListener('click', () => {
    const before = lt.filter(m => m.sal >= FADE).length;
    flip(() => { advance(6); render(); });
    const after = lt.filter(m => m.sal >= FADE).length;
    const top = [...day].sort((a, b) => score(b) - score(a))[0];
    status.textContent = `Six hours pass. ${before > after ? `${before - after} memor${before - after > 1 ? 'ies' : 'y'} faded below 0.22: out of automatic recall, still searchable.` : top ? `Recency falls; "${top.text}" still leads working memory.` : 'Quiet hours.'}`;
  });
  sleep.addEventListener('click', () => {
    if (!day.length) { status.textContent = 'Nothing new to consolidate. Capture something first.'; return; }
    const n = day.length;
    flip(() => {
      // jump to the next 03:00, then consolidate: salience starts from emotional tagging
      const to = (Math.floor((now - 3) / 24) + 1) * 24 + 3; advance(to - now);
      day.forEach(m => { m.sal = Math.min(1, .3 + .45 * m.emo + .2 * m.weight); m.last = -99; lt.push(m); });
      // procedural: habits learnt from what keeps happening
      const learn = (test, text) => { if (!lt.some(m => m.text === text) && test()) lt.push(Object.assign(mk(text, 'habit', .6, 0), { sal: .55 })); };
      learn(() => lt.filter(m => m.kind === 'sleep').length >= 1, 'Usually sleeps around 11:55pm');
      learn(() => lt.filter(m => m.kind === 'money' || m.kind === 'meal').length >= 3, 'Transport is the biggest spend');
      day = []; render();
    });
    emit('sfx', { k: 'sleep' });
    status.textContent = `Slept. ${n} items consolidated into long-term memory at 03:00, linked by day. Working memory starts empty.`;
  });
  capForm.addEventListener('submit', e => {
    e.preventDefault();
    const t = cap.value.trim().replace(/[<>]/g, ''); if (!t) return;
    const c = classify(t); const m = mk(t, c.kind, c.weight, c.emo);
    flip(() => { day.push(m); render(); });
    const rank = [...day].sort((a, b) => score(b) - score(a)).indexOf(m);
    status.textContent = rank < 7 ? `Captured as ${c.kind}. It enters working memory at chunk ${rank + 1} of 7.` : `Captured as ${c.kind}. Seven stronger chunks hold working memory; it waits outside.`;
    cap.value = '';
  });
  q.addEventListener('input', () => {
    render();
    const term = q.value.trim().toLowerCase(); if (!term) { status.textContent = ''; return; }
    const hits = lt.filter(m => m.text.toLowerCase().includes(term));
    const faded = hits.filter(m => m.sal < FADE).length;
    status.textContent = hits.length ? `${hits.length} found${faded ? `, ${faded} of them faded: out of automatic recall, never deleted` : ''}.` : lt.length ? 'No memory matches.' : 'Long-term memory is empty until the first sleep.';
  });
  render();
  status.textContent = 'Nine things happened today. Only seven fit in working memory.';
}
