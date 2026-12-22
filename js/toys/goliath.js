// GOLIATH III, miniature: the Day Dial on real Uturu time (sample day), and the Capture bar parser.
import { el, loop, lagosNow, state } from '../core.js';

// Sample day, clearly labelled as such. Kinds: sleep (dark side), class (solid), plan (hatched), free (dashed).
const DAY = [
  { k: 'sleep', a: 0, b: 6.5, t: 'sleep' }, { k: 'class', a: 8, b: 10, t: 'class' }, { k: 'plan', a: 10.5, b: 12, t: 'build' },
  { k: 'free', a: 12, b: 14, t: 'free period' }, { k: 'class', a: 14, b: 16, t: 'class' }, { k: 'plan', a: 17, b: 19.5, t: 'build' },
  { k: 'plan', a: 20.5, b: 22.5, t: 'render' }, { k: 'sleep', a: 23.5, b: 24, t: 'sleep' },
];
const REMINDERS = [9.5, 15.5, 21];

const FOOD = /\b(jollof|rice|beans|garri|eba|yam|bread|indomie|noodles|plantain|dodo|suya|egusi|okra|moi ?moi|akara|pap|spaghetti|chicken|fish|meat|tea|coffee|shawarma|pizza)\b/i;
const CATS = [[/transport|keke|okada|bus|cab|uber|bolt|fare/i, 'transport'], [FOOD, 'food'], [/data|airtime|recharge/i, 'data'], [/print|photocop|handout/i, 'printing'], [/rent|hostel|lodge/i, 'housing']];

export function parseCapture(text) {
  const out = []; const t = text.trim(); if (!t) return out;
  const rem = t.match(/^remind me (?:to )?(.+?)(?: (today|tomorrow|tonight))?(?: at)? ?(\d{1,2}(?::\d{2})? ?(?:am|pm))?$/i);
  if (rem) { out.push({ type: 'reminder', text: rem[1], when: [rem[2], rem[3]].filter(Boolean).join(' ') || 'unscheduled' }); return out; }
  const sl = t.match(/^slept (\d+(?:\.\d+)?) ?(h|hrs?|hours)/i); if (sl) { out.push({ type: 'sleep', text: `${sl[1]} h` }); return out; }
  // money: "paid 3500 for transport and 1200 for jollof", "₦1,200 jollof"
  const parts = t.replace(/^(paid|spent|bought)\s+/i, '').split(/\s*(?:,|\band\b|\+)\s*/i);
  for (const p of parts) {
    const m = p.match(/(?:₦|n|ngn)?\s?(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*(?:naira)?\s*(?:for|on)?\s*(.*)/i);
    if (m && m[1]) {
      const amt = parseFloat(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1), what = (m[3] || '').trim() || 'misc';
      const cat = (CATS.find(([re]) => re.test(what)) || [0, 'other'])[1];
      out.push({ type: 'money', amount: amt, text: what, cat });
      if (cat === 'food') out.push({ type: 'meal', text: what.match(FOOD)[0] });
    }
  }
  if (!out.length && FOOD.test(t) && /\b(ate|had|eating)\b/i.test(t)) out.push({ type: 'meal', text: t.match(FOOD)[0] });
  if (!out.length) out.push({ type: 'ask', text: t });
  return out;
}

export default function goliath(node) {
  node.append(el('p', { class: 'toy-title', text: 'GOLIATH III · Day Dial (sample day)' }));
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '-150 -150 300 300'); svg.setAttribute('role', 'img');
  svg.style.cssText = 'display:block;width:min(100%,340px);margin:34px auto 6px';
  const mk = (tag, attrs, parent = svg) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); parent.append(n); return n; };
  const defs = mk('defs', {});
  const pat = mk('pattern', { id: 'gl-hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs); mk('rect', { width: 6, height: 6, fill: 'rgba(229,170,66,.15)' }, pat); mk('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: '#e5aa42', 'stroke-width': 2 }, pat);
  const ang = hr => hr / 24 * 2 * Math.PI - Math.PI / 2; // midnight at top
  const pt = (hr, r) => [Math.cos(ang(hr)) * r, Math.sin(ang(hr)) * r];
  const arc = (a, b, r0, r1) => { const [x0, y0] = pt(a, r1), [x1, y1] = pt(b, r1), [x2, y2] = pt(b, r0), [x3, y3] = pt(a, r0), lg = b - a > 12 ? 1 : 0; return `M${x0} ${y0}A${r1} ${r1} 0 ${lg} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${lg} 0 ${x3} ${y3}Z`; };
  mk('circle', { r: 140, fill: '#0b0e15', stroke: 'rgba(159,227,220,.2)' });
  mk('path', { d: arc(18.5, 24, 0, 140), fill: 'rgba(30,40,70,.35)' }); mk('path', { d: arc(0, 6.5, 0, 140), fill: 'rgba(30,40,70,.35)' });
  for (let i = 0; i < 24; i++) { const [x0, y0] = pt(i, 128), [x1, y1] = pt(i, i % 6 ? 134 : 140); mk('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: 'rgba(233,241,239,.35)', 'stroke-width': i % 6 ? 1 : 2 }); }
  for (const h of [0, 6, 12, 18]) { const [x, y] = pt(h, 112); const t = mk('text', { x, y: y + 4, 'text-anchor': 'middle', fill: '#6b7884', 'font-size': 10, 'font-family': 'ui-monospace,monospace' }); t.textContent = String(h).padStart(2, '0'); }
  for (const b of DAY) {
    const style = b.k === 'class' ? { fill: '#9fe3dc' } : b.k === 'plan' ? { fill: 'url(#gl-hatch)', stroke: '#e5aa42', 'stroke-width': 1 } : b.k === 'free' ? { fill: 'none', stroke: '#c6ff3d', 'stroke-dasharray': '4 3', 'stroke-width': 1.5 } : { fill: 'rgba(120,140,220,.35)' };
    const p = mk('path', { d: arc(b.a, b.b, 78, 100), ...style }); const ti = document.createElementNS(NS, 'title'); ti.textContent = `${b.t} ${b.a}–${b.b}`; p.append(ti);
  }
  for (const r of REMINDERS) { const [x, y] = pt(r, 120); mk('circle', { cx: x, cy: y, r: 3.5, fill: '#e07a4f' }); }
  const needle = mk('line', { x1: 0, y1: 0, x2: 0, y2: -136, stroke: '#e07a4f', 'stroke-width': 3, 'stroke-linecap': 'round' });
  mk('circle', { r: 6, fill: '#e07a4f' });
  const now = mk('text', { x: 0, y: 34, 'text-anchor': 'middle', fill: '#e9f1ef', 'font-size': 20, 'font-weight': 700, 'font-family': 'ui-monospace,monospace' });
  const sub = mk('text', { x: 0, y: 52, 'text-anchor': 'middle', fill: '#9aa8b3', 'font-size': 9, 'font-family': 'ui-monospace,monospace' });
  const legend = el('p', { style: 'text-align:center;font:11px ui-monospace,monospace;color:#9aa8b3;margin:0 0 8px', text: 'solid class · hatched plan · dashed free · dots reminders · dark side sleep · needle = now in Uturu' });
  node.append(svg, legend);

  const input = el('input', { type: 'text', 'aria-label': 'Capture bar', placeholder: 'paid 3500 for transport and 1200 for jollof', style: 'flex:1;min-width:200px' });
  const list = el('ul', { style: 'list-style:none;margin:0;padding:8px 12px;display:grid;gap:6px;font:12.5px ui-monospace,monospace', 'aria-live': 'polite' });
  const ro = el('div', { class: 'readout' });
  const form = el('form', { class: 'toy-ui', onsubmit: e => { e.preventDefault(); capture(input.value || input.placeholder); input.value = ''; } },
    el('span', { style: 'color:#c6ff3d', text: '|||' }), input, el('button', { class: 'tbtn hot', type: 'submit', text: 'Capture' }));
  node.append(form, list, ro);
  let spent = 0;
  const ICON = { money: '₦', meal: '🍲', reminder: '⏰', sleep: '☾', ask: '?' };
  function capture(text) {
    const items = parseCapture(text);
    for (const it of items) {
      const label = it.type === 'money' ? `₦${it.amount.toLocaleString('en-NG')} · ${it.text} · ${it.cat}` : it.type === 'ask' ? `“${it.text}” → Ask Goliath` : `${it.type}: ${it.text}${it.when ? ' · ' + it.when : ''}`;
      const li = el('li', { style: 'display:flex;gap:8px;align-items:center;justify-content:space-between;border:1px solid rgba(159,227,220,.2);border-radius:10px;padding:6px 10px' },
        el('span', {}, `${ICON[it.type]}  ${label}`),
        el('button', { class: 'tbtn', type: 'button', text: 'Confirm', onclick: e => { e.currentTarget.replaceWith(el('span', { style: 'color:#c6ff3d', text: 'saved ✓' })); if (it.type === 'money') { spent += it.amount; ro.innerHTML = `Spent today: <b>₦${spent.toLocaleString('en-NG')}</b>. (In Goliath, balance ÷ recent daily spend becomes “money lasts ~N days”.)`; } } }));
      list.prepend(li);
    }
    while (list.children.length > 6) list.lastChild.remove();
  }
  ro.textContent = 'One bar for everything: money, meals, reminders, sleep. Try “remind me to submit CSC 301 tomorrow 4pm”. Nothing is saved off this page.';

  const tick = () => { const L = lagosNow(), hr = L.h + L.m / 60; const [x, y] = pt(hr, 136); needle.setAttribute('x2', x); needle.setAttribute('y2', y); now.textContent = L.text; const cur = DAY.find(b => hr >= b.a && hr < b.b); sub.textContent = cur ? `Uturu · ${cur.t}` : 'Uturu · open time'; };
  tick(); const timer = setInterval(tick, 30000);
  void loop; void state; void timer;
}
