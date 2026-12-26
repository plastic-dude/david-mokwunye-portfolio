// Ask the alien: the brain. No network, no model: BM25 over passages baked from David's READMEs and this
// page (js/mind-data.js, built by tools/build-mind.mjs), a skill lexicon, intent rules, and a composer that
// writes the answer from retrieved facts in the alien's voice. When the notes do not cover something it says
// so. Pure functions of the question: works in Node too (tools/test-mind.mjs).
import { tokens, norm, similar } from './mind-text.js';

let D = null, P = null, SK = null, IDF = null, VOC = null;
export async function load() {
  if (D) return D;
  D = (await import('./mind-data.js')).default;
  P = new Map(D.projects.map(p => [p.id, p]));
  SK = D.skills; IDF = D.idf; VOC = new Map(D.vocab.map((w, i) => [w, i]));
  return D;
}
export const ready = () => !!D;
export const size = () => D ? D.docs.length : 0;
export const project = id => P?.get(id);

const K1 = 1.4, B = .72;
// a few words that mean each other in his READMEs (three.js is how he ships WebGL)
const EXPAND = { webgl: ['threej'], threej: ['webgl'], '3d': ['threej', 'webgl'], gdscript: ['godot'], godot: ['gdscript'], llm: ['agent', 'ai'], agent: ['ai'] };
const KIND = { one: 1.2, fact: 1.25, page: 1.1, faq: .9, law: .8, readme: .85, repo: .55 };
/** BM25 over every passage; filter by project id(s). Returns [{i, s}] best first. */
export function search(q, { only = null, k = 8, boost = null, kinds = null } = {}) {
  const raw = Array.isArray(q) ? q : tokens(q);
  const qt = [...new Set(raw.flatMap(w => [w, ...(EXPAND[w] || [])]))].map(w => VOC.get(w)).filter(i => i !== undefined);
  if (!qt.length) return [];
  const want = new Set(qt), out = [];
  D.docs.forEach((d, i) => {
    if (only && !only.includes(d[1])) return;
    if (kinds && !kinds.includes(d[3])) return;
    const v = d[5]; let s = 0;
    for (let j = 0; j < v.length; j += 2) if (want.has(v[j])) { const tf = v[j + 1]; s += IDF[v[j]] * tf * (K1 + 1) / (tf + K1 * (1 - B + B * d[4] / D.avgdl)); }
    if (s > 0) { s *= KIND[d[3]] || 1; if (boost && d[1] && boost[d[1]]) s *= boost[d[1]]; out.push({ i, s }); }
  });
  return out.sort((a, b) => b.s - a.s).slice(0, k);
}
const doc = i => ({ t: D.docs[i][0], p: D.docs[i][1], a: D.docs[i][2], k: D.docs[i][3] });

/** skills named in a text, strongest first: [[id, hits]] */
export function skillsIn(text) {
  const t = ' ' + tokens(text, true).join(' ') + ' ';
  const hits = [];
  for (const [id, s] of Object.entries(SK)) { let n = 0; s.pats.forEach(p => { if (t.includes(' ' + p + ' ')) n += p.includes(' ') ? 2 : 1; }); if (n) hits.push([id, n]); }
  return hits.sort((a, b) => b[1] - a[1]);
}
const ALIAS = {
  flow: ['flow arena', 'flowarena', 'arena fighter', 'fighting game'], stitch: ['stitch and scale', 'stitch & scale', 'stitch', 'stitchnscale', 'knit', 'knitwear', 'crochet', 'grading'],
  monkeypost: ['monkey post', 'monkeypost', 'street football', 'football', 'soccer'], meridian: ['meridian', 'meridian aces', 'jet', 'jets', 'kestrel', 'flight sim', 'dogfight'],
  moneywey: ['moneywey', 'money wey', 'dormant account', 'unclaimed dividend', 'unclaimed'], autowood: ['autowood', 'auto wood'], oldbrain: ['old brain', 'oldbrain', 'cave'],
  coinkit: ['coin kit', 'coin saw', 'coinkit'], shotcraft: ['shotcraft', 'shot craft', 'lens'], skyrush: ['skyrush', 'sky rush', 'crash game', 'aviator'],
  terrafide: ['terrafide', 'cocoa', 'eudr', 'deforestation'], goliath: ['goliath'], campus: ['campus market', 'stall', 'stalls'], ocha: ['ocha', 'laundry'],
  festive: ['festive', 'greeting card', 'greeting cards'], archive: ['the archive', 'ebook', 'bookshelf'], dealer: ['dealer-seal', 'dealer seal', 'dealerseal', 'e-sign', 'esign'],
  ledger: ['ledger os', 'ledger-os'], area51: ['area 51', 'area-51', 'area51', 'leads'], searchpulse: ['searchpulse', 'search pulse', 'keyword research'], scopesnap: ['scopesnap', 'scope snap'],
  unburden: ['unburden', 'open loops'], usps: ['usps'], emlux: ['emlux', 'hive', 'protocol'], alienus: ['alienus'], aiaware: ['aiaware', 'ai aware'], tree: ['tree of knowledge', 'skills library'],
  portfolio: ['this site', 'this website', 'this page', 'your site', 'the site', 'portfolio'],
};
/** projects named in a text (aliases, then forgiving matches on single words) */
export function projectsIn(text) {
  const t = ' ' + norm(text).replace(/[^a-z0-9& -]+/g, ' ').replace(/\s+/g, ' ') + ' ';
  const out = [];
  for (const [id, al] of Object.entries(ALIAS)) if (al.some(a => t.includes(' ' + a + ' '))) out.push(id);
  if (!out.length) {
    const words = t.trim().split(' ').filter(w => w.length >= 5);
    for (const p of D.projects) {
      const nm = norm(p.name).replace(/[^a-z0-9]+/g, ''); const aw = [nm, ...(ALIAS[p.id] || []).flatMap(a => a.split(' '))].filter(x => x.length >= 5);
      if (words.some(w => aw.some(a => similar(w, a) > .6))) out.push(p.id);
    }
  }
  return out;
}

// ---------- voice ----------
let seed = 7;
const pick = arr => arr[(seed = (seed * 9301 + 49297) % 233280) % arr.length];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const list = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const unname = (pid, t) => { const p = P.get(pid); return p && t && t.startsWith(p.name + ': ') ? t.slice(p.name.length + 2) : t; };
const card = (pid, quote, why) => { const p = P.get(pid); if (!p) return null; return { pid, name: p.name, status: p.status, anchor: p.anchor, url: p.url || p.repo || null, quote: unname(pid, quote) || p.one, why: why || '' }; };
// the cleanest sentence about a project that fits the question: curated facts first, then its README, then the page
function bestQuote(pid, q, avoid = []) {
  for (const kinds of [['fact'], ['fact', 'readme', 'one'], null]) {
    const r = search(q, { only: [pid], k: 4, kinds }).map(x => unname(pid, doc(x.i).t)).find(t => !avoid.includes(t));
    if (r) return r;
  }
  return P.get(pid).one;
}
const factsOf = pid => D.docs.filter(d => d[1] === pid && d[3] === 'fact').map(d => d[0]);
const SHORT = { ai: 'AI', multiplayer: 'multiplayer', games: 'game', webgl: '3D and WebGL', film: 'film', python: 'Python', security: 'security', fintech: 'fintech', data: 'data', product: 'product', mobile: 'mobile', design: 'design', backend: 'back-end', react: 'front-end', typescript: 'TypeScript', javascript: 'JavaScript', godot: 'Godot', climate: 'climate', edtech: 'campus', testing: 'testing', devops: 'DevOps', performance: 'performance', geo: 'maps', audio: 'audio' };
const themeOf = pid => P.get(pid)?.theme;

// projects that prove a skill, best first (weight × how well their passages match the question)
function proof(skill, q) {
  const ps = D.projects.filter(p => p.skills.includes(skill)), only = ps.map(p => p.id);
  // what the question literally names counts most; the skill's vocabulary breaks ties
  const rel = new Map(), add = (hits, k) => hits.forEach(r => { const p = D.docs[r.i][1]; rel.set(p, Math.max(rel.get(p) || 0, r.s * k)); });
  add(search(q, { only, k: 60 }), 1);
  add(search(SK[skill].pats.slice(0, 30).join(' '), { only, k: 60 }), .3);
  return ps.map(p => ({ id: p.id, s: p.weight * (1 + (p.skills.indexOf(skill) < 3 ? .4 : 0)) * (1 + Math.min(2.5, (rel.get(p.id) || 0) / 4)) })).sort((a, b) => b.s - a.s);
}

// ---------- intents ----------
const RX = {
  jd: /(requirement|responsibilit|qualification|you will|you'll|we are looking|we're looking|must have|nice to have|about the role|the role|what you('ll)? bring|years of experience|job description|ideal candidate)/i,
  alienus: /\balienus\b/i,
  fight: /\b(fight me|duel me|1v1 me|challenge you|i (can|could|will) beat you|let'?s fight|square up)\b/i,
  greet: /^\s*(hi+|hello+|hey+|yo|hiya|howdy|good (morning|afternoon|evening)|sup|what'?s up|greetings)\b[\s!.,?]*(alien|david|mokdavony|there)?[\s!.?]*$/i,
  meta: /(are you (an? )?(ai|bot|robot|real|human|chatgpt|gpt|llm|alive)|how do you work|how does this work|who (made|built) you|what are you|is this (ai|chatgpt|gpt)|which model)/i,
  contact: /(hire|hiring|contact|reach (him|you|david)|email|e-mail|whatsapp|phone number|available|availability|freelance|work with (him|you)|collaborate|resume|résumé|\bcv\b|get in touch|dm|book (him|you))/i,
  where: /(where (is|does|do|are) (he|you|david)|based|live|located|come from|from where|nigeria|uturu|which country|time ?zone|student|university|school|study|studies|degree|education|how old|age)/i,
  stats: /(how many|number of|count of|languages?|tech stack|stack|what does he (use|code|write)|what do you (use|code|write)|most used|lines of code)/i,
  code: /(source code|open source|opensource|see the code|read the code|code public|public repo|private repo|github)/i,
  best: /(best|top|strongest|favou?rite|most impressive|flagship|proudest|coolest|hardest|biggest|greatest|most complex|most advanced|showcase)/i,
  can: /(can (he|you|david)|could (he|you|david)|is (he|david) (able|good)|are you (able|good)|does (he|david) (know|have|do|build|use|understand)|do you (know|have|do|build|use|understand)|experience (with|in)|ever (built|made|done|shipped)|(has|have) (he|david|you) (built|made|done|shipped|used)|familiar with|good at|skilled|proficient|worked (on|with))/i,
  what: /(what (has|did|have) (he|you|david) (built|made|ship|shipped|done)|what (does|do) (he|you) (build|make|do)|projects|show me (your|his) work|portfolio|what's here|what is here)/i,
  uranus: /\b(uranus|planet|space|alien life)\b/i,
  joke: /\b(joke|funny|make me laugh)\b/i,
};
export function isJob(q) {
  const lines = q.split(/\n/).filter(l => l.trim()).length;
  return q.length > 420 || (q.length > 160 && lines >= 3 && RX.jd.test(q)) || (q.length > 240 && RX.jd.test(q));
}

/** the answer: { kind, lead, body[], cards[], match?, secret?, topics[], follow[] } */
export function ask(raw) {
  const q = String(raw || '').trim().slice(0, 6000);
  seed = [...q].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 233280, 7);
  if (!q) return { kind: 'empty', lead: 'Ask me something, human. Anything about what I build.', body: [], cards: [], topics: [], follow: SUGGEST.slice(0, 3) };
  if (isJob(q)) return matchJob(q);
  if (RX.alienus.test(q)) return alienus();
  if (RX.fight.test(q)) return { kind: 'fight', secret: 'challenge', lead: 'Brave. My fighters are frame-perfect integers.', body: ['The arena bench below runs a ten-second duel at a fixed 60 Hz. Fight my bot, then replay the bout: same inputs, same trace, same seal. I am taking you there now.'], cards: [card('flow', bestQuote('flow', 'determinism trace frame data 60 fps'))], go: 'bench-duel', topics: ['games', 'flow'], follow: ['Can he build multiplayer?', 'What is Monkey Post?'] };
  if (/^\s*(up\s*)?nepa\b/i.test(q) || /nepa (took|take|don take) light/i.test(q)) return { kind: 'nepa', lead: /up/i.test(q) ? 'UP NEPA!' : 'NEPA don take light.', body: ['In Monkey Post, night matches lose the grid lights; the generator bulbs stay on, and shouting Up NEPA! brings the light back with a stamina boost. Watch this page.'], cards: [card('monkeypost', bestQuote('monkeypost', 'NEPA blackouts night lights'))], topics: ['monkeypost'], follow: ['What is Monkey Post?', 'Can he build multiplayer?'] };
  if (/\bfox\s*(two|2)\b/i.test(q)) return { kind: 'fox', lead: 'Fox Two. Kestrel on station.', body: ['FA-37 Kestrel, radar-guided missile away. In Meridian Aces you lock a Kr-29 Rook, fire, and pop flares when they fire back.'], cards: [card('meridian', bestQuote('meridian', 'missiles lock-on flares'))], topics: ['meridian'], follow: ['What is Meridian Aces?', 'Has he used Godot?'] };
  if (RX.greet.test(q)) return { kind: 'greet', lead: pick(['Greetings, specimen.', 'Hello, human. The dish is aligned.', 'Signal received. Hello.']), body: ['Ask me what I build, whether I can build something for you, or paste a whole job description and I will score the fit, requirement by requirement, with proof.'], cards: [], topics: [], follow: SUGGEST.slice(0, 4) };
  if (RX.meta.test(q)) return meta();
  const sk = skillsIn(q), pr = projectsIn(q);
  if (RX.contact.test(q) && !RX.can.test(q)) return contact();
  if (/meaning of life|purpose of life/i.test(q)) return { kind: 'life', lead: '42 is taken. Mine is shorter: take what is negative and turn it into something positive.', body: ['That is the 999 way, from the dedication in the credits. Everything on this page was built in that spirit, mostly late at night.'], cards: [], go: 'in-memory', topics: [], follow: SUGGEST.slice(0, 3) };
  if (RX.joke.test(q)) return { kind: 'joke', lead: 'A joke from Uranus:', body: ['Why did the alien commit every frame hash? Because on my planet, "it worked on my machine" is a crime against the determinism trace.'], cards: [card('coinkit')], topics: [], follow: ['What is Coin Kit?'] };
  if (RX.where.test(q) && !sk.length && !pr.length) return where();
  if (RX.stats.test(q) && !pr.length && (!sk.length || /language|stack|how many|number/i.test(q))) return stats(q);
  if (RX.code.test(q) && !sk.length && !pr.length) return code();
  if (RX.best.test(q)) return best(q, sk, pr);
  if (pr.length && (!sk.length || !RX.can.test(q))) return about(pr, q);
  if (sk.length) return capability(q, sk, pr);
  if (RX.what.test(q)) return overview();
  if (RX.uranus.test(q)) return { kind: 'uranus', lead: 'Uranus rolls on its side, 98° tilted. The sky on this page lights the pole the Sun really lights today.', body: ['That is the only claim about space I will make. Everything else I know is about what David builds.'], cards: [card('portfolio', bestQuote('portfolio', 'uranus sub-solar latitude orbital elements'))], topics: [], follow: SUGGEST.slice(0, 2) };
  return fallback(q);
}

export const SUGGEST = ['Can he build multiplayer?', "What's his best AI work?", 'Does he know Python?', 'What is GOLIATH?', 'Can he ship a product end to end?', 'Has he used WebGL?', 'What is MoneyWey?', 'How do I hire him?'];

function alienus() {
  return { kind: 'alienus', secret: 'alienus', voice: 'alienus', lead: 'Alienus here. Not the alien: his assistant.',
    body: ['The one answering on this page is a cardboard cutout of me: a search index and some rules, running in your browser. The real me lives on Telegram, routes every message to whichever model still has quota (Gemma 4 by default), and never forgets a thing David has not told me to forget.', 'I am built, not deployed. Do not tell him I said hello.'],
    cards: [card('alienus', bestQuote('alienus', 'quota routing memory telegram')), card('goliath', bestQuote('goliath', 'memory brain sleep'))].filter(Boolean), topics: ['ai', 'alienus'], follow: ["What's his best AI work?", 'What is the EMLUX protocol?'] };
}
function meta() {
  return { kind: 'meta', lead: 'I am not a chatbot. No model, no server, no network.',
    body: [`When this page was built, a script read David's READMEs and this site and baked ${D.docs.length} passages into an index. Your question is cut into stems, matched with BM25 against that index and a lexicon of ${Object.keys(SK).length} skills, and I compose the answer from whatever facts come back. If the facts are not there, I say so.`, 'It all runs on your device. Your question never leaves it.'],
    cards: [card('portfolio', bestQuote('portfolio', 'ask the alien index readmes device'))], topics: ['ai'], follow: ["What's his best AI work?", 'Can he build multiplayer?'] };
}
function contact() {
  return { kind: 'contact', lead: 'The verified frequency is GitHub: github.com/plastic-dude.',
    body: ['Or seal a message at TX-09: it is encrypted in your browser to my public key (ECDH P-256, AES-256-GCM), and only my private key in Uturu can open it. Your mail app or WhatsApp carries the sealed block; this page sends nothing.', 'I answer from Uturu, Nigeria (WAT, UTC+1).'],
    cards: [], go: 'contact', topics: ['contact'], follow: ['What does he build?', 'Paste a job description to check the fit'] };
}
function where() {
  return { kind: 'where', lead: 'Uturu, Abia State, Nigeria. I study at Abia State University (ABSU).',
    body: [`My clock is WAT (UTC+1). Officially I live on Uranus; the landing site is Uturu, and a whole chapter of this page (TX-04) is tools I built for the humans there: GOLIATH, Campus Market, Ocha, Festive Greetings, The Archive and MoneyWey.`],
    cards: [card('goliath'), card('campus')].filter(Boolean), go: 'uturu', topics: ['edtech'], follow: ['What is GOLIATH?', 'How do I hire him?'] };
}
function stats(q) {
  const s = D.stats, tot = s.langs.reduce((a, l) => a + l[1], 0);
  const top = s.langs.slice(0, 5).map(([k, v]) => `${k} ${(v / tot * 100).toFixed(0)}%`);
  return { kind: 'stats', lead: `${s.repos} repositories in the galaxy, opened over ${s.months} months since ${fmtMonth(s.first)}. ${s.public} are public.`,
    body: [`By bytes of code: ${list(top)}. Also GDScript (Godot), Shell and SQL. Front ends in React, Astro and vanilla ES modules; back ends on Supabase, Postgres, Redis and serverless functions; film in Python, Blender and Remotion.`],
    cards: [card('portfolio', 'The mission log at TX-06 charts every repository by the day it was opened, rebaked nightly from the GitHub API.')], go: 'mission', topics: ['stats'], follow: ['Does he know Python?', 'Has he used WebGL?'] };
}
const fmtMonth = d => d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'mid-2026';
function code() {
  const pub = D.projects.filter(p => p.repo).map(p => p.name);
  return { kind: 'code', lead: 'Some open, most sealed.',
    body: [`Public repositories you can read: ${list(pub)}. The products people pay for or rely on (Flow Arena, Stitch & Scale, GOLIATH, Terrafide and the rest) keep their source sealed; this page describes them from their READMEs and links only to what is live.`],
    cards: D.projects.filter(p => p.repo && p.id !== 'tree').slice(0, 3).map(p => card(p.id)), topics: [], follow: ['What is MoneyWey?', 'What is Old Brain?'] };
}
function about(pr, q) {
  const ids = pr.slice(0, 3); const p = P.get(ids[0]);
  const qs = q + ' ' + p.name;
  const hits = [['fact'], ['readme', 'page']].flatMap(kinds => search(qs, { only: [p.id], k: 3, kinds }).map(r => doc(r.i).t)).filter(t => !t.startsWith(p.name + ':'));
  const facts = [...new Set([...hits, ...factsOf(p.id)])].slice(0, 2);
  const priv = !p.repo && !p.url ? ' Its source is sealed, so I describe it and do not link it.' : '';
  return { kind: 'about', lead: `${p.name}: ${p.one}`, body: [...facts, `Status: ${p.status}.${priv}`].filter(Boolean),
    cards: ids.map((id, i) => card(id, i === 0 ? null : bestQuote(id, q))).filter(Boolean), go: p.anchor, topics: [p.theme, ...P.get(ids[0]).skills.slice(0, 2), p.id],
    follow: followFor(p.skills[0], ids) };
}
function capability(q, sk, pr) {
  const [skill] = sk[0]; const S = SK[skill];
  let ranked = proof(skill, q);
  if (pr.length) ranked = ranked.sort((a, b) => (pr.includes(b.id) ? 1 : 0) - (pr.includes(a.id) ? 1 : 0));
  const top = ranked.slice(0, 3);
  if (!top.length) return honest(q, S.label);
  const n = ranked.length, lead = n >= 3
    ? pick([`Yes. ${n} of my builds prove ${S.label}.`, `Affirmative: ${S.label}, in ${n} of my builds.`, `Yes, and I can prove it ${n} times.`])
    : n === 2 ? `Yes. Twice, properly: ${P.get(top[0].id).name} and ${P.get(top[1].id).name}.` : `Yes, once and properly: ${P.get(top[0].id).name}.`;
  const p0 = P.get(top[0].id);
  const q0 = bestQuote(p0.id, q + ' ' + S.pats.slice(0, 30).join(' '));
  const body = [`The strongest proof is ${p0.name}: ${q0.charAt(0).toLowerCase() === q0.charAt(0) ? q0 : q0}`];
  if (sk[1]) { const s2 = SK[sk[1][0]]; const r2 = proof(sk[1][0], q).filter(r => !top.some(t => t.id === r.id))[0] || proof(sk[1][0], q)[0]; if (r2) body.push(`${cap(s2.label)} too: ${P.get(r2.id).name}.`); }
  return { kind: 'can', lead, body, cards: top.slice(1).map(t => card(t.id, bestQuote(t.id, q + ' ' + S.pats.slice(0, 30).join(' ')))).filter(Boolean),
    cardsLead: card(p0.id, null), go: p0.anchor, topics: [skill, ...top.map(t => t.id)], follow: followFor(skill, top.map(t => t.id)) };
}
function best(q, sk, pr) {
  const skill = sk[0]?.[0];
  if (pr.length && !skill) return about(pr, q);
  const pool = skill ? proof(skill, q).slice(0, 3) : D.projects.filter(p => p.id !== 'portfolio').sort((a, b) => b.weight - a.weight || b.n - a.n).slice(0, 3).map(p => ({ id: p.id }));
  if (!pool.length) return honest(q, skill ? SK[skill].label : 'that');
  const p0 = P.get(pool[0].id);
  const lead = skill ? `My best ${SHORT[skill] || SK[skill].label} work: ${p0.name}.` : pick([`If you see one thing, see ${p0.name}.`, `My flagship: ${p0.name}.`]);
  const why = bestQuote(p0.id, q + ' ' + (skill ? SK[skill].pats.slice(0, 30).join(' ') : ''), [p0.one]);
  const body = [p0.one, why !== p0.one ? why : '', pool.length > 1 ? `Close behind: ${list(pool.slice(1).map(x => P.get(x.id).name))}.` : ''].filter(Boolean);
  return { kind: 'best', lead, body, cardsLead: card(p0.id, null), cards: pool.slice(1).map(x => card(x.id, bestQuote(x.id, q))).filter(Boolean), go: p0.anchor, topics: [skill, ...pool.map(x => x.id)].filter(Boolean), follow: followFor(skill || p0.skills[0], pool.map(x => x.id)) };
}
function overview() {
  const themes = [['film', 'Film from code', ['autowood', 'oldbrain', 'shotcraft']], ['games', 'Games', ['flow', 'monkeypost', 'meridian']], ['exact', 'Exact tools', ['stitch', 'terrafide']], ['uturu', 'For Uturu', ['goliath', 'campus', 'moneywey']], ['agents', 'Agents', ['emlux', 'alienus', 'aiaware']]];
  return { kind: 'what', lead: 'Five obsessions, one alien.', body: themes.map(([, n, ids]) => `${n}: ${list(ids.map(i => P.get(i).name))}.`),
    cards: ['autowood', 'flow', 'stitch', 'goliath'].map(i => card(i)), topics: [], follow: SUGGEST.slice(0, 3) };
}
function honest(q, label) {
  const near = search(q, { k: 3 });
  return { kind: 'unknown', lead: `Not that I can prove. Nothing in my READMEs shows ${label}.`, body: ['I only claim what my repositories say. ' + (near.length ? 'The nearest thing in my notes:' : 'Ask me about film, games, AI agents, tools for Uturu, or paste a job description.')],
    cards: near.slice(0, 2).map(r => card(doc(r.i).p, doc(r.i).t)).filter(Boolean), topics: [], follow: SUGGEST.slice(0, 3) };
}
function fallback(q) {
  const raw = norm(q).split(/[^a-z0-9+#]+/).filter(w => w.length > 2 && !tokens(w).every(t => VOC.has(t)) && tokens(w).length);
  const qt = tokens(q), known = qt.filter(w => VOC.has(w)), unknown = raw;
  const hits = search(q, { k: 6 });
  const top = hits[0]?.s || 0;
  const qd = [...new Set(qt.filter(w => VOC.has(w)))].map(w => VOC.get(w));
  const cover = hits[0] ? qd.filter(t => { const v = D.docs[hits[0].i][5]; for (let j = 0; j < v.length; j += 2) if (v[j] === t) return true; return false; }).length : 0;
  if (!hits.length || top < 4.2 || (unknown.length >= known.length && top < 9) || (qd.length >= 2 && cover < 2)) {
    const term = unknown.length ? `"${unknown.slice(0, 2).join(' ')}"` : 'that';
    return { kind: 'unknown', lead: pick([`My notes don't cover ${term}.`, `Nothing about ${term} in my logs, and I don't invent.`, `Signal lost on ${term}.`]),
      body: [hits.length ? 'The closest thing I have:' : 'Ask me what I build, whether I can build something, or paste a job description.'],
      cards: hits.slice(0, 2).map(r => card(doc(r.i).p, doc(r.i).t)).filter(Boolean), topics: [], follow: SUGGEST.slice(0, 3) };
  }
  const seen = new Set(); const cards = [];
  hits.forEach(r => { const d = doc(r.i); if (d.p && !seen.has(d.p) && cards.length < 3) { seen.add(d.p); cards.push(card(d.p, d.t)); } });
  const first = doc(hits[0].i);
  return { kind: 'search', lead: pick(['Here is what my logs say.', 'From my field notes:', 'Found it in my notes.']), body: [first.t], cards: cards.slice(first.p ? 1 : 0),
    cardsLead: first.p ? card(first.p, null) : null, go: first.a, topics: [...seen], follow: first.p ? followFor(P.get(first.p)?.skills[0], [first.p]) : SUGGEST.slice(0, 3) };
}
function followFor(skill, ids) {
  const f = [];
  const nm = id => P.get(id)?.name;
  if (ids?.[1] && nm(ids[1])) f.push(`What is ${nm(ids[1])}?`);
  const more = { multiplayer: "What's his best game?", games: 'Can he build multiplayer?', ai: 'What is GOLIATH?', film: 'What is AutoWood Studio?', security: 'What is Dealer-seal?', python: 'What is MoneyWey?', webgl: 'Can he build multiplayer?', fintech: 'What is MoneyWey?', product: "What's his best work?", data: 'What is SearchPulse?' }[skill];
  if (more) f.push(more);
  f.push(pick(['Paste a job description to check the fit', 'How do I hire him?', 'Does he know Python?']));
  return [...new Set(f)].slice(0, 3);
}

// ---------- job description: mission match ----------
const SKIP = /(benefit|perk|salary|compensation|we offer|equal opportunit|insurance|vacation|pto|paid time|about us|our company|our mission|apply|applicants|visa|401k|stock option|equity|diversity|inclusive|headquarter)/i;
const YEARS = /(\d+)\s*\+?\s*(?:-\s*\d+\s*)?(?:years?|yrs?)/i;
const DEGREE = /(degree|bachelor|b\.?sc|bs\/ms|master'?s|computer science|cs graduate|graduate)/i;
const SOFT = /(communicat|team ?player|collaborat|stakeholder|english|self-starter|ownership|autonomous|independent|curious|fast-paced|mentor|leadership|initiative|problem[- ]solv)/i;
const PLACE = /(remote|on-?site|hybrid|relocat|time ?zone|office|based in|located in|overlap)/i;
const INTRO = /^(about (the|this|us)|we('| a)re |we |our |join |at [A-Z]|this role|the role|in this role|you will join|company)/i;
const TITLE = /^[^.,:;]{0,48}\b(developer|engineer|designer|architect|lead|intern|manager|programmer|artist)s?\b[^.,:;]{0,24}$/i;
const ASKS = /(experience|familiar|knowledge|proficien|expert|strong|built|build|ship|comfortable|ability|understanding|background|track record|hands-on|plus|bonus|preferred|required|must)/i;
const ENGINES = /\b(unity|unreal|c#|csharp|c\+\+|cpp)\b/i;
export function requirements(jd) {
  const lines = jd.replace(/\r/g, '').split(/\n+|•|·|;|\s[-–*]\s(?=[A-Z])/).flatMap(l => l.length > 220 ? l.split(/(?<=[.!?])\s+/) : [l])
    .map(l => l.replace(/^[\s\-–*•·]+|^\d+[.)]\s+/, '').trim()).filter(l => (l.length >= 12 || /^[a-z0-9.+#/ -]{2,30}$/i.test(l)) && l.length <= 300 && !SKIP.test(l) && !/:\s*$/.test(l) && !INTRO.test(l) && !TITLE.test(l));
  const scored = lines.map(l => ({ l, sk: skillsIn(l), y: YEARS.test(l), d: DEGREE.test(l), so: SOFT.test(l), pl: PLACE.test(l), ask: ASKS.test(l) }))
    .filter(x => x.sk.length || x.y || x.d || x.so || x.pl || x.ask || x.l.length < 31 || search(x.l, { k: 1 })[0]?.s > 6);
  // keep the most specific lines first, at most 12
  return scored.slice(0, 14);
}
export function matchJob(jd) {
  const reqs = requirements(jd);
  if (!reqs.length) return { kind: 'unknown', lead: 'I read it twice and found no requirements I can test.', body: ['Paste the list of requirements or responsibilities, one per line, and I will score each one with proof.'], cards: [], topics: [], follow: [] };
  const rows = []; const tally = new Map();
  for (const r of reqs) {
    let status = 'none', say = '', cards = [], w = 1;
    if (r.sk.length) {
      const sids = r.sk.slice(0, 2).map(s => s[0]);
      const pr = sids.flatMap(s => proof(s, r.l).slice(0, 3));
      const uniq = []; pr.forEach(p => { if (!uniq.some(u => u.id === p.id)) uniq.push(p); });
      const strong = uniq.filter(p => P.get(p.id).weight >= .8).length;
      status = uniq.length >= 2 || strong >= 1 ? 'strong' : uniq.length ? 'partial' : 'none';
      cards = uniq.slice(0, 2).map(p => p.id);
      say = cards.length ? `${cap(SK[sids[0]].label)}: ${list(cards.map(id => P.get(id).name))}.` : `No proof of ${SK[sids[0]].label} in my repositories.`;
      if (r.y) { say += ` The years I can't prove: I have been shipping on GitHub since ${fmtMonth(D.stats.first)}.`; if (status === 'strong') status = 'partial'; }
    } else if (r.y) { status = 'partial'; say = `Years I can't prove: shipping on GitHub since ${fmtMonth(D.stats.first)}, ${D.stats.repos} repositories in ${D.stats.months} months.`; }
    else if (r.d) { status = 'partial'; say = 'Student at Abia State University, Uturu: the degree is in progress.'; }
    else if (r.so) { status = 'partial'; w = .5; say = 'Self-directed by design: I run fleets of AI agents under written protocols and ship to real users in Uturu.'; cards = ['emlux']; }
    else if (r.pl) { status = 'note'; w = 0; say = 'Based in Uturu, Nigeria (WAT, UTC+1); remote by nature.'; }
    else {
      const h = search(r.l, { k: 3 }); const top = h[0];
      if (ENGINES.test(r.l)) { status = 'none'; cards = ['meridian', 'flow']; say = 'No Unity, Unreal or C++ in my repositories. The engines I ship on are Godot 4 (Meridian Aces) and three.js (Flow Arena, Monkey Post).'; }
      else if (top && top.s > 9 && D.docs[top.i][1]) { status = 'partial'; cards = [D.docs[top.i][1]]; say = `Nearest proof: ${unname(D.docs[top.i][1], D.docs[top.i][0])}`; }
      else { status = 'none'; say = 'Nothing in my READMEs proves this. I would rather say so than pretend.'; }
    }
    if (/(\bplus\b|bonus|nice to have|preferred|ideally)/i.test(r.l) && w > 0) w *= .5;
    cards.forEach(id => tally.set(id, (tally.get(id) || 0) + (status === 'strong' ? 2 : 1)));
    rows.push({ req: r.l, status, say, cards: cards.map(id => card(id, bestQuote(id, r.l))).filter(Boolean), w });
  }
  const scoreable = rows.filter(r => r.w > 0);
  const pct = Math.round(100 * scoreable.reduce((a, r) => a + r.w * ({ strong: 1, partial: .5, none: 0 }[r.status] ?? 0), 0) / Math.max(.5, scoreable.reduce((a, r) => a + r.w, 0)));
  const top = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
  const s = rows.filter(r => r.status === 'strong').length, n = rows.filter(r => r.status === 'none').length;
  const lead = pct >= 75 ? `Mission match ${pct}%. Strong fit: send me the mission.` : pct >= 50 ? `Mission match ${pct}%. A real fit, with gaps I won't hide.` : `Mission match ${pct}%. Partial fit; here is exactly where.`;
  return { kind: 'match', lead, body: [`I read ${rows.length} requirement${rows.length > 1 ? 's' : ''}: ${s} proven, ${rows.length - s - n} partly, ${n} with no proof in my repositories.${top.length ? ` The exhibits that carry it: ${list(top.map(id => P.get(id).name))}.` : ''}`],
    match: { pct, rows }, cards: top.map(id => card(id)).filter(Boolean), go: top[0] ? P.get(top[0]).anchor : null, topics: ['hiring', ...top], follow: ['How do I hire him?', "What's his best work?"] };
}
