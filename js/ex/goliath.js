// GOLIATH III replica. Locked screen with the alien eyes ("Still here."), then the Today screen:
// a faithful Day Dial on Uturu's real clock, the Capture bar typing a line, and the Confirm sheet
// that splits it into entries. Demo entries come from the README screenshots; the parser is real.
import { $, $$, state, lagosNow } from '../core.js';

const NS = 'http://www.w3.org/2000/svg';
const FOOD = /\b(jollof|rice|beans|garri|eba|yam|bread|indomie|noodles|plantain|dodo|suya|egusi|okra|moi ?moi|akara|pap|spaghetti|chicken|fish|meat|tea|coffee|shawarma|pizza)\b/i;
const CATS = [[/transport|keke|okada|bus|cab|uber|bolt|fare/i, 'Transport'], [FOOD, 'Food'], [/data|airtime|recharge/i, 'Data & airtime'], [/print|photocop|handout/i, 'School'], [/rent|hostel|lodge/i, 'Housing']];
export function parseCapture(text) {
  const out = []; const t = text.trim(); if (!t) return out;
  const rem = t.match(/^remind me (?:to )?(.+?)(?: (today|tomorrow|tonight))?(?: at)? ?(\d{1,2}(?::\d{2})? ?(?:am|pm))?$/i);
  if (rem) { out.push({ type: 'reminder', text: rem[1], when: [rem[2], rem[3]].filter(Boolean).join(' ') || 'unscheduled' }); return out; }
  const sl = t.match(/^slept (\d+(?:\.\d+)?) ?(h|hrs?|hours)/i); if (sl) { out.push({ type: 'sleep', text: `${sl[1]} h` }); return out; }
  const earned = /^(got|received|earned|sold)\b/i.test(t);
  const parts = t.replace(/^(paid|spent|bought|got|received|earned|sold)\s+/i, '').split(/\s*(?:,|\band\b|\+)\s*/i);
  for (const p of parts) {
    const m = p.match(/(?:₦|n|ngn)?\s?(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*(?:naira)?\s*(?:for|on|from)?\s*(.*)/i);
    if (m && m[1]) {
      const amt = parseFloat(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1), what = (m[3] || '').trim() || 'misc';
      const cat = (CATS.find(([re]) => re.test(what)) || [0, 'Other'])[1];
      out.push({ type: 'money', amount: amt, note: what.replace(/^\w/, c => c.toUpperCase()), cat, dir: earned ? 'Earned' : 'Spent' });
    }
  }
  if (!out.length) out.push({ type: 'ask', text: t });
  return out;
}
const naira = n => '₦' + Math.round(n).toLocaleString('en-NG');

// demo day (from the README screens): sleep, two classes, plan blocks, a free period, reminders
const BLOCKS = [{ k: 'sleep', a: 0.6, b: 5.2 }, { k: 'class', a: 10, b: 12 }, { k: 'class', a: 14, b: 16 }, { k: 'plan', a: 16.6, b: 18.2 }, { k: 'free', a: 17.5, b: 21 }];
const CLASSES = [{ h: 10, code: 'CSC 301', sub: 'Operating Systems · LT 2' }, { h: 14, code: 'MTH 201', sub: 'from the timetable' }];
const REMINDERS = [20.2];

function dial(svg) {
  const mk = (tag, a, p = svg) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); p.append(n); return n; };
  const ang = h => h / 24 * Math.PI * 2 - Math.PI / 2;
  const pt = (h, r) => [Math.cos(ang(h)) * r, Math.sin(ang(h)) * r];
  const arc = (a, b, r) => { const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r); return `M${x1} ${y1} A${r} ${r} 0 ${b - a > 12 ? 1 : 0} 1 ${x2} ${y2}`; };
  const defs = mk('defs', {});
  const pat = mk('pattern', { id: 'gl-hatch', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(40)' }, defs);
  mk('rect', { width: 5, height: 5, fill: '#ebe9e3' }, pat); mk('line', { x1: 0, y1: 0, x2: 0, y2: 5, stroke: '#1b1f1a', 'stroke-width': 2.4 }, pat);
  const ticks = mk('g', { class: 'gl-ticks' });
  for (let i = 0; i < 96; i++) { const h = i / 4, big = i % 12 === 0, mid = i % 4 === 0; const [x1, y1] = pt(h, 126), [x2, y2] = pt(h, big ? 116 : mid ? 120 : 123); mk('line', { x1, y1, x2, y2, stroke: '#1b1f1a', 'stroke-width': big ? 1.4 : .7, opacity: big ? .9 : .55 }, ticks); }
  [0, 3, 6, 9, 12, 15, 18, 21].forEach(h => { const [x, y] = pt(h, 140); mk('text', { x, y: y + 3, 'text-anchor': 'middle', 'font-size': 8.5, 'font-family': 'JetBrains Mono, monospace', fill: '#1b1f1a', opacity: .75 }, ticks).textContent = String(h).padStart(2, '0'); });
  mk('circle', { r: 104, fill: 'none', stroke: '#1b1f1a', 'stroke-width': .8, 'stroke-dasharray': '3 3', opacity: .55, class: 'gl-ring' });
  const arcs = mk('g', {});
  BLOCKS.forEach(b => {
    const d = arc(b.a, b.b, 104);
    if (b.k === 'sleep') mk('path', { d: arc(b.a, b.b, 112), stroke: '#8d8f88', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round', class: 'gl-arc' }, arcs);
    else if (b.k === 'class') mk('path', { d, stroke: '#1b1f1a', 'stroke-width': 13, fill: 'none', class: 'gl-arc' }, arcs);
    else if (b.k === 'plan') mk('path', { d, stroke: 'url(#gl-hatch)', 'stroke-width': 13, fill: 'none', class: 'gl-arc' }, arcs);
    else mk('path', { d: arc(b.a, b.b, 96), stroke: '#1b1f1a', 'stroke-width': 1.2, 'stroke-dasharray': '2 3', fill: 'none', opacity: .6, class: 'gl-arc' }, arcs);
  });
  REMINDERS.forEach(h => { const [x, y] = pt(h, 104); mk('circle', { cx: x, cy: y, r: 3.2, fill: '#1b1f1a' }); });
  const needle = mk('g', { class: 'gl-needle' });
  const nl = mk('line', { x1: 0, y1: 0, x2: 0, y2: 0, stroke: '#b8502a', 'stroke-width': 1.6 }, needle);
  const nd = mk('circle', { r: 3.6, fill: '#b8502a' }, needle);
  const center = mk('g', { 'text-anchor': 'middle', fill: '#1b1f1a' });
  mk('text', { y: -30, 'font-size': 8, 'letter-spacing': 2, 'font-family': 'JetBrains Mono, monospace', opacity: .7 }, center).textContent = 'NEXT';
  const big = mk('text', { y: 6, 'font-size': 34, 'font-family': 'Instrument Serif, Georgia, serif' }, center);
  const code = mk('text', { y: 26, 'font-size': 11, 'font-weight': 700, 'letter-spacing': 1, 'font-family': 'Inter, sans-serif' }, center);
  const sub = mk('text', { y: 40, 'font-size': 8.5, 'font-family': 'Inter, sans-serif', opacity: .65 }, center);
  function tick() {
    const L = lagosNow(), now = L.h + L.m / 60;
    const [x1, y1] = pt(now, 106), [x2, y2] = pt(now, 128); nl.setAttribute('x1', x1); nl.setAttribute('y1', y1); nl.setAttribute('x2', x2); nl.setAttribute('y2', y2); nd.setAttribute('cx', x2); nd.setAttribute('cy', y2);
    const next = CLASSES.find(c => c.h > now) || { ...CLASSES[0], h: CLASSES[0].h + 24 };
    const mins = Math.round((next.h - now) * 60);
    big.textContent = `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`; code.textContent = next.code; sub.textContent = next.sub;
  }
  tick(); setInterval(tick, 30000);
  return { ticks, arcs: $$('.gl-arc', svg), needle, center };
}

function dateLine() {
  const d = new Date();
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(d).map(x => [x.type, x.value]));
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); const wk = Math.ceil(((d - start) / 864e5 + start.getUTCDay() + 1) / 7);
  return `${p.weekday} ${p.day} ${p.month} · WK ${wk} · ${p.hour}:${p.minute}${(p.dayPeriod || '').toUpperCase().replace(/\s/g, '')} WAT`.toUpperCase();
}

function entryHTML(e, i) {
  return `<div class="gl-entry"><header><span>ENTRY ${i + 1}</span><u>Remove</u></header><div class="gl-fields">
  <label>AMOUNT ₦<span>${Math.round(e.amount)}</span></label><label>TYPE<span class="seg"><em class="${e.dir === 'Spent' ? 'on' : ''}">Spent</em><em class="${e.dir === 'Earned' ? 'on' : ''}">Earned</em></span></label>
  <label>CATEGORY<span>${e.cat} ▾</span></label><label>NOTE<span>${e.note}</span></label></div></div>`;
}

export default function goliath(ex, { gsap }) {
  const lock = $('#gl-lock', ex), app = $('#gl-app', ex), sheet = $('#gl-sheet', ex), entries = $('#gl-entries', ex), capT = $('#gl-cap-text', ex), save = $('#gl-save', ex);
  $('#gl-date', ex).textContent = dateLine(); setInterval(() => { $('#gl-date', ex).textContent = dateLine(); }, 30000);
  const D = dial($('#gl-dial', ex));
  const eyes = $$('.gl-eye', ex);
  let unlocked = false;

  function showSheet(list) {
    const money = list.filter(e => e.type === 'money');
    entries.innerHTML = money.map(entryHTML).join('');
    const total = money.reduce((s, e) => s + (e.dir === 'Spent' ? -e.amount : e.amount), 0);
    save.textContent = `Save ${money.length} · ${total < 0 ? '−' : '+'}${naira(Math.abs(total))}`;
    if (gsap) gsap.fromTo(sheet, { yPercent: 105 }, { yPercent: 0, duration: .7, ease: 'expo.out' }); else sheet.style.transform = 'none';
  }
  const hideSheet = () => { if (gsap) gsap.to(sheet, { yPercent: 105, duration: .6, ease: 'expo.in' }); else sheet.style.transform = ''; };
  if (gsap) gsap.set(sheet, { yPercent: 105 });
  save.addEventListener('click', () => { hideSheet(); capT.textContent = ''; });
  $('.gl-sheet-h span', ex).addEventListener('click', hideSheet);

  // try-your-own Capture bar
  const out = $('#gl-out', ex);
  $('#gl-form', ex).addEventListener('submit', e => {
    e.preventDefault(); const v = $('#gl-input', ex).value; const r = parseCapture(v);
    out.textContent = r.map(x => x.type === 'money' ? `→ ${x.dir.toLowerCase()} ${naira(x.amount)} · ${x.cat} · "${x.note}"` : x.type === 'reminder' ? `→ reminder: ${x.text} (${x.when})` : x.type === 'sleep' ? `→ sleep logged: ${x.text}` : '→ not a log line. Goes to Ask Goliath.').join('\n');
    if (r.some(x => x.type === 'money')) { if (!unlocked) unlock(true); capT.textContent = v; showSheet(r); }
  });
  $('#gl-input', ex).value = 'paid 3500 for transport and 1200 for jollof';

  function unlock(fast) {
    if (unlocked) return; unlocked = true;
    if (!gsap || state.tier === 0) { lock.style.display = 'none'; return; }
    const tl = gsap.timeline(), lean = state.tier <= 1;
    tl.to(eyes, { scaleY: .08, duration: .12, ease: 'power2.in' })
      .to(lock, { yPercent: -100, duration: fast ? .5 : .9, ease: 'expo.inOut' }, '+=.05')
      .from($$('.gl-top, .gl-date, .gl-head, .gl-sub', ex), { y: 18, opacity: 0, stagger: .07, duration: .8 }, '-=.35')
      // lean phones fade the dial's 104 ticks as one group and skip the arcs' SVG scale (each scaled
      // SVG element costs a bounding-box measure); the needle still sweeps in
      .from(lean ? D.ticks : D.ticks.children, lean ? { opacity: 0, duration: .5, ease: 'none' } : { opacity: 0, stagger: { each: .006, from: 'start' }, duration: .2, ease: 'none' }, '-=.5')
      .from(D.arcs, lean ? { opacity: 0, stagger: .08, duration: .5 } : { opacity: 0, scale: .8, transformOrigin: '0 0', stagger: .08, duration: .7, ease: 'back.out(1.7)' }, '-=.9')
      .from(D.needle, { rotate: -200, transformOrigin: '0 0', opacity: 0, duration: 1.2, ease: 'expo.out' }, '-=.6')
      .from(D.center, { opacity: 0, y: 8, duration: .6 }, '-=.8')
      .from($$('.gl-capture, .gl-reads > div', ex), { y: 20, opacity: 0, stagger: .06, duration: .6 }, '-=.6');
    if (!fast) {
      const line = 'paid 3500 for transport and 1200 for jollof', o = { n: 0 };
      tl.to(o, { n: line.length, duration: 2.2, ease: 'none', onUpdate: () => { capT.textContent = line.slice(0, Math.round(o.n)); } }, '+=.4')
        .call(() => showSheet(parseCapture(line)), null, '+=.35')
        .call(() => { gsap.fromTo(save, { scale: 1 }, { scale: .94, duration: .12, yoyo: true, repeat: 1 }); }, null, '+=2.4')
        .call(() => { hideSheet(); capT.textContent = ''; }, null, '+=.3');
    }
  }
  $('#gl-open', ex).addEventListener('click', () => unlock(false));
  if (!gsap || state.tier === 0) { unlock(true); return; }

  // the eyes watch the pointer and blink
  const look = e => {
    if (unlocked) return; const r = lock.getBoundingClientRect();
    const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 300)), dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * .3)) / 300));
    gsap.to($$('.gl-glint', ex), { x: dx * 10, y: dy * 5, duration: .5, overwrite: 'auto' });
    gsap.to(eyes, { x: dx * 3, y: dy * 2, duration: .6, overwrite: 'auto' });
  };
  addEventListener('pointermove', look, { passive: true });
  const blink = () => { if (unlocked) return; gsap.to(eyes, { scaleY: .1, duration: .09, yoyo: true, repeat: 1, ease: 'power2.inOut' }); gsap.delayedCall(2.5 + Math.random() * 3, blink); };
  gsap.delayedCall(1.6, blink);
  window.ScrollTrigger.create({ trigger: '#gl-phone', start: 'top 55%', once: true, onEnter: () => gsap.delayedCall(1.8, () => unlock(false)) });
  gsap.from('#gl-phone', { y: 80, rotate: -3, opacity: 0, duration: 1.3, scrollTrigger: { trigger: '#gl-phone', start: 'top 88%', once: true } });
  const fan = $$('#gl-fan img', ex);
  gsap.set(fan, { rotate: 0, xPercent: 0 });
  gsap.to(fan, { rotate: i => [-14, 0, 14][i], xPercent: i => [-58, 0, 58][i], y: i => [26, 0, 26][i], ease: 'none', scrollTrigger: { trigger: '#gl-fan', start: 'top 90%', end: 'center 50%', scrub: .6 } });
}
