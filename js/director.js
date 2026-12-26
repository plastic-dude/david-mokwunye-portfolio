// The director: the page reads its visitor and recuts itself. It watches only what this tab already sees
// (which exhibit sits in the middle of the screen and for how long, the questions asked of the alien, the
// buttons pressed on the benches) and keeps it in this module's memory: nothing is stored, nothing is sent.
// From that it (1) splices the chapter you clearly came for in earlier, while it is still below you, (2)
// leaves director's notes where your questions are answered, (3) swaps the alien's suggestions, and (4)
// writes the ending: "Your cut", a line in the credits and the last card, about the visit you actually had.
import { $, $$, state, on, emit, toast, onScroll, idle, store, SECRETS } from './core.js';
import { note } from './fieldlog.js';
import { vessel } from './aware.js';

const CH_THEME = { film: 'film', arena: 'games', exact: 'exact', uturu: 'uturu', hive: 'agents' };
const THEME_CH = Object.fromEntries(Object.entries(CH_THEME).map(([c, t]) => [t, c]));
const THEME_NAME = { film: 'film made by code', games: 'games', exact: 'exact tools', uturu: 'tools for Uturu', agents: 'AI agents' };
const SKILL_THEME = { games: 'games', multiplayer: 'games', webgl: 'games', godot: 'games', film: 'film', audio: 'film', ai: 'agents', testing: 'agents', devops: 'agents', fintech: 'uturu', edtech: 'uturu', product: 'uturu', data: 'uturu', climate: 'exact', geo: 'exact', security: 'exact', design: 'exact', hiring: null };
const PROJ_THEME = { autowood: 'film', oldbrain: 'film', coinkit: 'film', shotcraft: 'film', flow: 'games', skyrush: 'games', monkeypost: 'games', meridian: 'games', stitch: 'exact', terrafide: 'exact', scopesnap: 'exact', goliath: 'uturu', campus: 'uturu', ocha: 'uturu', festive: 'uturu', archive: 'uturu', moneywey: 'uturu', dealer: 'uturu', ledger: 'uturu', area51: 'uturu', unburden: 'uturu', usps: 'uturu', emlux: 'agents', alienus: 'agents', aiaware: 'agents', tree: 'agents', searchpulse: 'agents' };
const PROJ_EX = { flow: 'ex-flow', autowood: 'ex-autowood', oldbrain: 'ex-oldbrain', shotcraft: 'ex-shotcraft', stitch: 'ex-stitch', terrafide: 'ex-terrafide', goliath: 'ex-goliath', campus: 'ex-campus', ocha: 'ex-ocha', festive: 'ex-festive', archive: 'ex-archive', monkeypost: 'ex-monkeypost', meridian: 'ex-meridian', moneywey: 'ex-moneywey', skyrush: 'bench-skyrush', dealer: 'bench-chain', coinkit: 'bench-chunks' };
const SUGGEST = {
  games: ['Can he build multiplayer?', 'How does the rollback netcode work?', 'What is Meridian Aces?', 'Has he used Godot?', 'How does Skyrush prove it is fair?'],
  film: ['How does AutoWood Studio work?', 'Can an AI agent make films?', 'What is Shotcraft?', 'Does he know Blender?', 'What is Old Brain?'],
  exact: ['How does Stitch & Scale grade sizes?', 'What is Terrafide?', 'Does he use cryptography?', 'Can he build maps?', 'Paste a job description'],
  uturu: ['What is GOLIATH?', 'What is MoneyWey?', 'Can he ship a product end to end?', 'Does he build for Nigeria?', 'How do I hire him?'],
  agents: ["What's his best AI work?", 'Who is Alienus?', 'How does he run AI agents?', 'Does he know MCP?', 'Are you ChatGPT?'],
};

const M = { left: new Map(), qn: new Map(), score: { film: 0, games: 0, exact: 0, uturu: 0, agents: 0 }, dwell: new Map(), visits: new Map(), presses: new Map(), asks: [], acts: {}, order: [], spliced: [], notes: new Set(), lead: null, lingerToasts: 0, pct: null };
const nameOf = el => (el.querySelector(':scope > .ex-bar .ex-name')?.textContent || el.querySelector('.ch-no span:last-child')?.textContent || el.id).trim();
const themeOf = el => { const ch = el.closest('.chapter'); return ch ? CH_THEME[ch.id] : null; };
const bump = (t, v) => { if (t && t in M.score) { M.score[t] += v; schedule(); } };

let evalT = 0;
const schedule = () => { clearTimeout(evalT); evalT = setTimeout(evaluate, 1200); };

export default function director({ ask } = {}) {
  // ---- what sits in the middle of the screen, and for how long
  const live = new Map();
  const watch = $$('.chapter, .ex, .bench, #ask, .also, .mission');
  const io = new IntersectionObserver(es => es.forEach(e => {
    const el = e.target, id = el.id || nameOf(el);
    if (e.isIntersecting) {
      live.set(el, performance.now());
      if (el.classList.contains('chapter') && CH_THEME[el.id] !== undefined && !M.order.includes(el.id)) M.order.push(el.id);
      else if (el.classList.contains('chapter') && !M.order.includes(el.id)) M.order.push(el.id);
      // a return counts only after being away for a while (a jump back, not a wobble at the edge)
      const away = performance.now() - (M.left.get(id) || -1e9);
      const v = (M.visits.get(id) || 0) + (away > 8000 ? 1 : 0); M.visits.set(id, Math.max(1, v));
      if (v === 2 && (el.classList.contains('ex') || el.classList.contains('bench'))) note(`Came back to ${nameOf(el)}. Second visit, noted.`, 'dwell');
      if (el.classList.contains('ex') || el.classList.contains('bench')) annotate(el);
    } else if (live.has(el)) {
      const ms = performance.now() - live.get(el); live.delete(el); M.left.set(id, performance.now());
      M.dwell.set(id, (M.dwell.get(id) || 0) + ms);
      if (!el.classList.contains('chapter')) bump(themeOf(el), ms / 10000);
    }
  }), { rootMargin: '-38% 0px -38% 0px' });
  watch.forEach(n => io.observe(n));
  // a long look is the strongest signal of all; say so once, and only once or twice a visit
  setInterval(() => {
    if (document.hidden) return;
    live.forEach((t0, el) => {
      const id = el.id || nameOf(el), total = (M.dwell.get(id) || 0) + performance.now() - t0;
      if ((el.classList.contains('ex') || el.classList.contains('bench')) && total > 25000 && !M.notes.has('linger:' + id) && M.lingerToasts < 2) {
        M.notes.add('linger:' + id); M.lingerToasts++;
        toast(`${Math.round(total / 1000)} s on ${nameOf(el)}. Noted. (In this tab only, and gone when you close it.)`, 4200);
        note(`Lingered on ${nameOf(el)} for ${Math.round(total / 1000)} s. I am adjusting the cut.`, 'dwell'); bump(themeOf(el), 4);
      }
    });
  }, 2500);

  // ---- what it does
  document.addEventListener('click', e => {
    const b = e.target.closest('button, a.btn'); if (!b) return;
    const host = b.closest('.ex, .bench'); if (!host) return;
    M.presses.set(host.id, (M.presses.get(host.id) || 0) + 1); bump(themeOf(host), 1.5);
  }, { passive: true });
  on('act', ({ k, m }) => { const key = k + ':' + m; M.acts[key] = (M.acts[key] || 0) + 1; M.acts[k] = (M.acts[k] || 0) + 1; bump(k === 'duel' || k === 'skyrush' ? 'games' : null, 3);
    if (k === 'duel' && m === 'replay' && M.acts[key] === 2) note('Watched the same fight replay twice. Same inputs, same seal. You are checking my work.', 'dwell'); });
  on('sfx', ({ k }) => { if (['crack', 'seal', 'recall', 'sleep'].includes(k)) M.acts[k] = (M.acts[k] || 0) + 1; });
  on('ojoro', () => { M.acts.ojoro = (M.acts.ojoro || 0) + 1; bump('games', 2); });
  on('asked', a => {
    M.asks.push(a); if (a.pct != null) M.pct = a.pct;
    const themes = new Set((a.topics || []).map(t => SKILL_THEME[t] || PROJ_THEME[t]).filter(Boolean));
    themes.forEach(t => bump(t, a.kind === 'match' ? 4 : 6));
    note(`Asked me: "${a.q.length > 70 ? a.q.slice(0, 70).replace(/\s+\S*$/, '') + '…' : a.q.replace(/\s+/g, ' ')}"${a.pct != null ? ` (mission match ${a.pct}%)` : ''}.`, 'secret');
    // the exhibits that answered it carry the question when they are reached
    (a.topics || []).forEach(t => { const ex = PROJ_EX[t]; if (ex && !M.notes.has('q:' + ex)) M.pendingQ = Object.assign(M.pendingQ || {}, { [ex]: a.q }); });
  });

  // ---- the ending is written as the reader approaches it, and kept current while it is on screen
  const yc = $('#yourcut');
  if (yc) {
    let on2 = false, iv = 0;
    new IntersectionObserver(es => { on2 = es.some(e => e.isIntersecting); if (on2) { writeEnding(); clearInterval(iv); iv = setInterval(() => on2 && writeEnding(), 4000); } else clearInterval(iv); }, { rootMargin: '600px 0px' }).observe(yc);
  }
  M.ask = ask;
  return { memory: M, ending: writeEnding };
}

// ---------- recutting ----------
function leader() {
  const s = Object.entries(M.score).sort((a, b) => b[1] - a[1]);
  return s[0][1] >= 9 && s[0][1] >= 1.5 * Math.max(1, s[1][1]) ? s[0][0] : null;
}
function evaluate() {
  const t = leader(); if (!t) return;
  if (t !== M.lead) {
    M.lead = t;
    M.ask?.suggest?.(SUGGEST[t]);
    $$('.ex.dir-focus').forEach(n => n.classList.remove('dir-focus'));
    $$(`#${THEME_CH[t]} .ex`).forEach(n => n.classList.add('dir-focus'));
    note(`Read you as someone who came for ${THEME_NAME[t]}. The alien's suggestions now lean that way.`, 'secret');
  }
  if (!M.spliced.includes(t) && M.spliced.length < 2) splice(t);
}
const quiet = ms => new Promise(res => { let last = performance.now(); const off = onScroll(() => { last = performance.now(); }); const chk = () => (performance.now() - last > ms ? (off(), res()) : setTimeout(chk, 250)); chk(); });
async function splice(t) {
  const ch = document.getElementById(THEME_CH[t]); if (!ch || M.order.includes(ch.id)) return;
  const below = el => el.getBoundingClientRect().top > innerHeight * 1.15;
  if (!below(ch)) return;
  const movable = Object.keys(CH_THEME).map(id => document.getElementById(id)).filter(Boolean);
  const first = movable.find(c => !M.order.includes(c.id) && below(c));
  if (!first) return;
  M.spliced.push(t);
  const why = reason(t);
  if (first === ch) { // already next: just say so where it begins
    addNote(ch.querySelector('.ch-head'), `${why} It is next anyway. Carry on.`); return;
  }
  await quiet(600); await idle();
  if (!below(ch) || !below(first)) { M.spliced.pop(); return; }
  first.before(ch); ch.classList.add('spliced');
  addNote(ch.querySelector('.ch-head'), `${why} So I cut ${ch.dataset.tx} in here, ahead of where it was filmed.`);
  window.ScrollTrigger?.refresh(); emit('spliced', ch.id);
  toast(`Director: ${nameOf(ch)} moved up for you. You'll see why.`, 4200);
  note(`Recut the film: ${ch.dataset.tx} (${nameOf(ch)}) spliced in ahead of ${first.dataset.tx}.`, 'secret');
}
function reason(t) {
  const q = [...M.asks].reverse().find(a => (a.topics || []).some(x => (SKILL_THEME[x] || PROJ_THEME[x]) === t));
  if (q) return `You asked me ${quoted(q.q)}`;
  const top = [...M.dwell.entries()].map(([id, ms]) => [document.getElementById(id), ms]).filter(([el]) => el && themeOf(el) === t).sort((a, b) => b[1] - a[1])[0];
  if (top) return `You spent ${Math.round(top[1] / 1000)} s with ${nameOf(top[0])}.`;
  return `You keep circling ${THEME_NAME[t]}.`;
}
function addNote(where, text) {
  if (!where || where.querySelector('.dnote')) return;
  const p = document.createElement('p'); p.className = 'dnote fresh'; p.textContent = text; where.append(p);
}
// an exhibit reached after a question about it says so, once
function annotate(el) {
  const q = M.pendingQ?.[el.id]; if (!q || M.notes.has('q:' + el.id)) return;
  M.notes.add('q:' + el.id); delete M.pendingQ[el.id];
  const where = el.querySelector(':scope > .ex-note') || el.querySelector('.bench-copy');
  const k = (M.qn.get(q) || 0) + 1; M.qn.set(q, k);
  addNote(where, k === 1 ? `You asked me ${quoted(q)} This is part of the answer.` : k === 2 ? `More proof for ${quoted(q)}` : `And one more, for the same question.`);
}

// ---------- the ending ----------
const plural = (n, w) => `${n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'}`;
function writeEnding() {
  const list = $('#yc-list'); if (!list) return;
  const L = [];
  const arrived = new Date(performance.timeOrigin || Date.now());
  const mine = arrived.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const lag = arrived.toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' });
  const mins = Math.max(1, Math.round((Date.now() - arrived) / 60000));
  L.push(`You arrived at <b>${mine}</b> your time (${lag} in Uturu), on a vessel I rendered at tier ${state.tier}, and stayed about <b>${mins} minute${mins > 1 ? 's' : ''}</b>.`);
  const asks = M.asks;
  if (asks.length) {
    const first = asks[0].q.replace(/\s+/g, ' ');
    L.push(`You asked me ${asks.length} question${asks.length > 1 ? 's' : ''}. The first: <b>“${esc(first.length > 80 ? first.slice(0, 80).replace(/\s+\S*$/, '') + '…' : first)}”</b>${asks[0].lead ? ` I said: ${esc(asks[0].lead)}` : ''}`);
    if (M.pct != null) L.push(`You handed me a mission brief. I scored the fit at <b>${M.pct}%</b> and showed my working.`);
  } else L.push('You never asked me anything. The alien noticed. (He is up at the top, waiting.)');
  const ex = [...M.dwell.entries()].map(([id, ms]) => [document.getElementById(id), ms]).filter(([el, ms]) => el && (el.classList.contains('ex') || el.classList.contains('bench')) && ms > 4000).sort((a, b) => b[1] - a[1]);
  if (ex[0]) L.push(`You lingered <b>${Math.round(ex[0][1] / 1000)} s</b> at ${esc(nameOf(ex[0][0]))}${ex[1] ? `, then ${Math.round(ex[1][1] / 1000)} s at ${esc(nameOf(ex[1][0]))}` : ''}.`);
  const a = M.acts;
  if (a.duel) L.push(`You took the duel ${plural(a['duel:live'] || 0)}${a['duel:replay'] ? ` and watched it replay ${plural(a['duel:replay'])}: same inputs, same seal` : ''}${a['duel:demo'] ? `, and let the demo pilot fight ${plural(a['duel:demo'])}` : ''}.`.replace('took the duel 0 times', 'never threw a punch, but watched the duel'));
  if (a.skyrush) L.push(`You flew Skyrush ${plural(a.skyrush)}. Every crash was decided before takeoff, and I proved it.`);
  if (a.crack) L.push('You forged a line of the audit chain and watched every seal after it snap.');
  if (a.seal) L.push('You sealed a transmission to me. Only my key in Uturu can read it.');
  if (a.ojoro) L.push('You called <b>Ojoro!</b> on a captain who shaved half a pace. Respect.');
  if (a.recall || a.sleep) L.push('You poked at GOLIATH\'s brain and watched it remember.');
  const back = [...M.visits.entries()].map(([id, n]) => [document.getElementById(id), n]).filter(([el, n]) => el && el.classList.contains('ex') && n >= 3).sort((x, y) => y[1] - x[1])[0];
  if (back) L.push(`You came back to ${esc(nameOf(back[0]))} ${back[1]} times. I would too.`);
  const t = leader() || M.lead;
  if (t) L.push(`From your questions and where you stopped, you came for <b>${THEME_NAME[t]}</b>.${M.spliced.includes(t) ? ' So I recut the film and spliced that chapter in earlier.' : ''}`);
  const tx = id => document.getElementById(id)?.dataset.tx || id;
  const seen = M.order.filter(id => document.getElementById(id)?.dataset.tx);
  if (seen.length > 1) L.push(`Your cut: ${seen.map(tx).join(' → ')}.`);
  const skipped = Object.keys(CH_THEME).concat(['galaxy', 'law', 'human']).filter(id => !M.order.includes(id)).map(id => document.getElementById(id)).filter(Boolean);
  if (skipped.length && seen.length > 2) L.push(`You skipped ${skipped.slice(0, 3).map(el => esc(nameOf(el))).join(', ')}. ${skipped.length > 1 ? 'They' : 'It'} will still be here.`);
  const found = store.get('secrets', []).length, total = Object.keys(SECRETS).length;
  L.push(found ? `You found <b>${found} of ${total}</b> secrets.${found < total ? ' The rest are still hidden; one of them is a question.' : ' All of them. Nobody does that.'}` : `You found none of the ${total} secrets. One of them is a question you could ask me.`);
  list.innerHTML = L.map(l => `<li><span>${l}</span></li>`).join('');
  // the credits and the last card
  const ry = $('#roll-you'), rd = $('#roll-you-dd');
  if (ry && rd) { ry.hidden = false; rd.innerHTML = `You, specimen #${String(vessel.specimen || 0).padStart(4, '0')}<small>${asks.length ? 'who asked the alien ' + asks.length + ' question' + (asks.length > 1 ? 's' : '') : a.duel ? 'who fought the duel' : 'who watched quietly'}</small>`; }
  const ey = $('#ends-you');
  if (ey) { ey.hidden = false; ey.textContent = { games: 'Rematch any time. The arena never closes.', film: 'The studio keeps rendering after you leave.', exact: 'Every stitch accounted for. Yours too.', uturu: 'Greetings from Uturu. Come and see it.', agents: 'The hive keeps working while you sleep.' }[t] || 'Come back. I will notice.'; }
}
// “question” with sentence punctuation that never doubles up
function quoted(q, end) { const t = q.replace(/\s+/g, ' ').trim(); const c = t.length > 60 ? t.slice(0, 60).replace(/\s+\S*$/, '') + '…' : t; return `“${c}”` + (end || !/[.?!…]$/.test(c) ? '.' : ''); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
