// Ask the alien: the console. The brain is js/mind.js; its knowledge (js/mind-data.js, ~110 KB) is fetched
// from this same site only when someone starts asking. Answers are written here, on the device; the
// question is never stored or sent. The same console lifts into a dock from anywhere (the ?! button, the /
// key), and the terminal's `ask` and `match` print the same answers as text.
import { $, $$, state, emit, secret, toast } from './core.js';

const CHIPS = ['Who is David?', 'Can he build multiplayer?', "What's his best AI work?", 'Does he know Python?', 'What is Monkey Post?', 'Can he ship a product end to end?'];
const JD_SAMPLE = `Frontend / Creative Developer
Requirements:
- Strong JavaScript and TypeScript
- Experience with WebGL or three.js
- Built and shipped real products to users
- Comfortable with React and modern tooling
- Experience integrating AI / LLM features
- Kubernetes experience is a plus
- Excellent communication skills`;
let mind = null, mindP = null, consoleEl, out, form, q, stateEl, chipsEl, dock = null, home = null, asked = 0;
const fast = () => state.tier <= 1 || state.reducedMotion;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function brain() { return mindP || (mindP = import('./mind.js').then(async m => { await m.load(); mind = m; const n = $('#ask-n'); if (n) n.textContent = String(m.size()); return m; })); }

export function init() {
  consoleEl = $('#ask-console'); if (!consoleEl) return;
  out = $('#ask-out'); form = $('#ask-form'); q = $('#ask-q'); stateEl = $('#ask-state'); chipsEl = $('#ask-chips');
  out.querySelectorAll('.bench-nojs').forEach(n => n.remove());
  setChips(CHIPS, true);
  const warm = () => brain();
  q.addEventListener('focus', warm, { once: true });
  // phones scroll the focused field into view and can leave the console's header under the fixed bar: put it back
  q.addEventListener('focus', () => setTimeout(clearBar, 380)); q.addEventListener('pointerenter', warm, { once: true });
  q.addEventListener('input', () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, innerHeight * .4) + 'px'; });
  q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && q.value.length < 400) { e.preventDefault(); form.requestSubmit(); } });
  q.addEventListener('paste', () => setTimeout(() => { if (q.value.length > 400) { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, innerHeight * .4) + 'px'; stateEl.textContent = 'brief received · press ▸'; } }, 0));
  form.addEventListener('submit', e => { e.preventDefault(); const v = q.value.trim(); if (!v) { q.focus(); return; } submit(v); q.value = ''; q.style.height = ''; });
  out.addEventListener('click', onOutClick);
  chipsEl.addEventListener('click', e => { const b = e.target.closest('.ask-chip'); if (!b) return; if (b.dataset.jd) { q.value = JD_SAMPLE; q.focus(); q.dispatchEvent(new Event('input')); stateEl.textContent = 'sample brief loaded · press ▸'; return; } submit(b.textContent); });
  $('#ask-open')?.addEventListener('click', () => open());
  $('#hero-ask')?.addEventListener('click', () => open());
  addEventListener('keydown', e => {
    const t = e.target, typing = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t?.isContentEditable;
    if (!typing && e.key === '/' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); open(); }
    if (e.key === 'Escape' && dock && !dock.hidden) close();
  });
}

/** keep the console's header line below the fixed top bar (in the page, not in the dock) */
function clearBar() {
  if (!consoleEl || consoleEl.closest('.ask-dock')) return;
  const bar = $('header.bar')?.getBoundingClientRect().bottom || 0, r = consoleEl.getBoundingClientRect();
  if (r.top < bar + 4 && r.bottom > bar + 60) scrollBy({ top: r.top - bar - 10, behavior: fast() ? 'auto' : 'smooth' });
}
function setChips(list, jd) {
  chipsEl.scrollLeft = 0;
  chipsEl.innerHTML = list.map(c => `<button type="button" class="ask-chip">${esc(c)}</button>`).join('') + (jd ? '<button type="button" class="ask-chip jd" data-jd="1">Paste a job description ▸ try a sample</button>' : '');
}
/** the director swaps the suggestions to fit what this visitor cares about */
export function suggest(list) { if (chipsEl && list?.length) setChips(['Who is David?', ...list.filter(x => !/^who is david\??$/i.test(x))].slice(0, 5), true); }

export function open(text) {
  if (!consoleEl) return;
  const sec = $('#ask'); const r = sec.getBoundingClientRect();
  const onScreen = r.top < innerHeight * .6 && r.bottom > innerHeight * .4;
  if (!onScreen) {
    if (!dock) {
      dock = document.createElement('div'); dock.className = 'ask-dock'; dock.hidden = true;
      dock.setAttribute('role', 'dialog'); dock.setAttribute('aria-modal', 'true'); dock.setAttribute('aria-label', 'Ask the alien');
      dock.innerHTML = '<button type="button" class="ask-dock-x" aria-label="Close">×</button>';
      dock.addEventListener('click', e => { if (e.target === dock || e.target.closest('.ask-dock-x')) close(); });
      document.body.append(dock);
    }
    home = home || consoleEl.parentNode;
    dock.append(consoleEl); dock.hidden = false; document.documentElement.style.overflow = 'hidden';
  }
  brain();
  if (text) submit(text); else setTimeout(() => q.focus({ preventScroll: true }), 30);
}
export function close() {
  if (!dock || dock.hidden) return;
  dock.hidden = true; home?.append(consoleEl); document.documentElement.style.overflow = '';
}

async function submit(text) {
  stateEl.textContent = 'reading my notes'; stateEl.classList.add('busy');
  emit('typing', true); // the living favicon spins its ring until the answer is written
  let m;
  try { m = await brain(); } catch (err) { console.error('mind failed', err); stateEl.textContent = 'signal lost'; stateEl.classList.remove('busy'); emit('typing', false); return; }
  const a = m.ask(text);
  stateEl.classList.remove('busy'); stateEl.textContent = a.kind === 'match' ? `mission match ${a.match.pct}%` : 'answered';
  asked++;
  render(text, a);
  clearBar();
  if (a.secret) setTimeout(() => secret(a.secret), 600);
  emit('asked', { q: text, kind: a.kind, topics: a.topics || [], pct: a.match?.pct, lead: a.lead, n: asked });
  if (a.kind === 'fight') setTimeout(() => jump('bench-duel'), fast() ? 300 : 1400);
  if (a.kind === 'nepa' || a.kind === 'fox') import('./discover.js').then(d => setTimeout(() => (a.kind === 'nepa' ? d.nepa(/up/i.test(text)) : d.foxtwo()), 700));
}

function cardHTML(c, lead) {
  if (!c) return '';
  const st = esc(c.status || '');
  const ext = c.url ? `<a class="evc-x" href="${esc(c.url)}" rel="noopener" title="${/github\.com/.test(c.url) ? 'Repository' : 'Live'}">↗</a>` : '';
  return `<div class="evc-wrap" style="position:relative"><a class="evc${lead ? ' lead' : ''}" href="#${esc(c.anchor)}" data-jump="${esc(c.anchor)}"><span class="evc-k">${lead ? 'Exhibit A' : 'Evidence'} · ${st}</span><b>${esc(c.name)}</b><q>${esc(c.quote)}</q><span class="evc-go">jump to it ▸</span></a>${ext}</div>`;
}
const ring = p => `conic-gradient(#c6ff3d ${(+p).toFixed(1)}%, rgba(159,227,220,.14) 0)`;
function matchHTML(m) {
  const glyph = { strong: '●', partial: '◐', none: '○', note: '·' };
  const rows = m.rows.map(r => `<li class="st-${r.status}"><i aria-label="${r.status}">${glyph[r.status]}</i><span class="mm-req">${esc(r.req)}</span><span class="mm-say">${esc(r.say)}${r.cards.slice(0, 2).map(c => `<a href="#${esc(c.anchor)}" data-jump="${esc(c.anchor)}">${esc(c.name)} ▸</a>`).join('')}</span></li>`).join('');
  return `<div class="mm"><div class="mm-wrap"><div class="mm-dial" style="background:${ring(fast() ? m.pct : 0)}" data-p="${m.pct}"></div><div class="mm-num"><b data-n="${m.pct}">${fast() ? m.pct : 0}%</b><small>mission match</small></div></div><ol class="mm-rows">${rows}</ol></div>`;
}

function render(text, a) {
  out.querySelectorAll('.ans').forEach(n => n.classList.add('old'));
  while (out.querySelectorAll('.ans').length > 4) out.lastElementChild.remove();
  const art = document.createElement('article');
  art.className = 'ans ' + a.kind + (a.voice ? ' ' + a.voice : '');
  const cards = (a.cardsLead ? cardHTML(a.cardsLead, true) : '') + a.cards.map(c => cardHTML(c)).join('');
  art.innerHTML = `<p class="ans-q">${esc(text.length > 220 ? text.slice(0, 220) + '…' : text)}</p><p class="ans-lead"></p>${a.body.map(p => `<p class="ans-p">${esc(p)}</p>`).join('')}${a.match ? matchHTML(a.match) : ''}${cards ? `<div class="ans-cards">${cards}</div>` : ''}${a.follow?.length ? `<div class="ans-follow">${a.follow.map(f => `<button type="button" class="ask-chip"${/job description/i.test(f) ? ' data-jd="1"' : ''}>${esc(f)}</button>`).join('')}</div>` : ''}`;
  out.prepend(art); out.dataset.count = String(asked);
  const lead = art.querySelector('.ans-lead');
  const mark = () => { lead.innerHTML = esc(a.lead).replace(/\bALIEN\b/, '<b class="truename">ALIEN</b>'); };
  if (fast()) { mark(); emit('typing', false); return; }
  // the lead is typed out; the rest develops in after it
  const rest = [...art.children].filter(n => n !== lead && !n.classList.contains('ans-q'));
  rest.forEach(n => { n.style.opacity = '0'; });
  let i = 0; const step = Math.max(1, Math.round(a.lead.length / 40));
  const tick = () => {
    i = Math.min(a.lead.length, i + step); lead.textContent = a.lead.slice(0, i) + (i < a.lead.length ? '▍' : '');
    if (i < a.lead.length) return setTimeout(tick, 18);
    mark(); emit('typing', false);
    const g = window.gsap;
    if (g) g.fromTo(rest, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .6, stagger: .08, ease: 'expo.out', clearProps: 'transform' });
    else rest.forEach(n => { n.style.opacity = ''; });
    const dial = art.querySelector('.mm-dial');
    if (dial && g) { const o = { p: 0 }, num = art.querySelector('.mm-num b'); g.to(o, { p: +dial.dataset.p, duration: 1.4, ease: 'expo.out', onUpdate() { dial.style.background = ring(o.p); num.textContent = Math.round(o.p) + '%'; } }); }
  };
  tick();
}

function onOutClick(e) {
  const chip = e.target.closest('.ask-chip');
  if (chip) { if (chip.dataset.jd) { q.value = JD_SAMPLE; q.focus(); q.dispatchEvent(new Event('input')); stateEl.textContent = 'sample brief loaded · press ▸'; } else submit(chip.textContent); return; }
  const j = e.target.closest('[data-jump]');
  if (j && !e.metaKey && !e.ctrlKey) { e.preventDefault(); jump(j.dataset.jump); }
}
export function jump(id) {
  close();
  const t = document.getElementById(id); if (!t) return;
  emit('jump', id);
  if (location.hash !== '#' + id) location.hash = '#' + id; else t.scrollIntoView({ block: 'start' });
  // a pin or a late image above the target can shift it after the jump: if it ended up under the fixed bar, settle it below
  const settle = () => { const b = $('header.bar')?.getBoundingClientRect().bottom || 0, r = t.getBoundingClientRect().top; if (r < b + 4 && r > -innerHeight) scrollBy(0, r - b - 12); };
  setTimeout(settle, 420); setTimeout(settle, 1100);
  setTimeout(() => { t.classList.remove('jumped'); void t.offsetWidth; t.classList.add('jumped'); setTimeout(() => t.classList.remove('jumped'), 2400); }, 450);
}

/** plain-text answer for the terminal */
export async function text(qs, { job = false } = {}) {
  const m = await brain(); const a = job ? m.matchJob(qs) : m.ask(qs);
  const lines = [a.lead, ...a.body];
  if (a.match) a.match.rows.forEach(r => lines.push(`  ${{ strong: '●', partial: '◐', none: '○', note: '·' }[r.status]} ${r.req}\n      ${r.say}`));
  const cs = [a.cardsLead, ...a.cards].filter(Boolean);
  if (cs.length) lines.push('evidence: ' + cs.map(c => `${c.name} (#${c.anchor})`).join(' · '));
  if (a.secret) secret(a.secret);
  emit('asked', { q: qs, kind: a.kind, topics: a.topics || [], pct: a.match?.pct, lead: a.lead, n: ++asked, via: 'terminal' });
  return lines.join('\n');
}
export { toast };
