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
// a passage that can stand as an answer: a real sentence, never a README title line ("DAVID.skills — The Tree of Knowledge 🌳.")
const PICT = /\p{Extended_Pictographic}/u;
export function prose(t) {
  t = String(t || '').trim();
  const words = t.split(/\s+/).filter(w => /[a-z]{2,}/i.test(w));
  if (words.length < 6) return false;
  if (PICT.test(t) && t.length < 90) return false;
  if (t.length < 90 && /\s[—–]\s/.test(t) && !/[,;:]/.test(t.replace(/\s[—–]\s/, ' '))) return false;
  if (!/[a-z]{3,}/.test(t) || /:\s*$/.test(t) || /\.(tar\.gz|tgz|zip)\b/.test(t)) return false;
  const all = t.split(/\s+/); if (all.filter(w => /\d/.test(w)).length > all.length * .3) return false;
  return true;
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
const card = (pid, quote, why) => { const p = P.get(pid); if (!p) return null; const qt = unname(pid, quote); return { pid, name: p.name, status: p.status, anchor: p.anchor, url: p.url || p.repo || null, quote: qt && prose(qt) ? qt : p.one, why: why || '' }; };
// the cleanest sentence about a project that fits the question: curated facts first, then its README, then the page
function bestQuote(pid, q, avoid = []) {
  for (const kinds of [['fact'], ['fact', 'readme', 'one'], null]) {
    const r = search(q, { only: [pid], k: 4, kinds }).map(x => unname(pid, doc(x.i).t)).find(t => !avoid.includes(t) && prose(t));
    if (r) return r;
  }
  return P.get(pid).one;
}
// of a quote's sentences, the one the question is about; a bare stack list reads as "<one-liner> Stack: …"
const STACKY = s => { const w = s.replace(/[.]$/, '').split(/,\s*/); return w.length >= 3 && w.every(x => x.trim().split(/\s+/).length <= 3); };
function focus(quote, q, p) {
  const ss = quote.split(/(?<=[.!?])\s+(?=[A-Z0-9])/); if (ss.length < 2 && !STACKY(quote)) return quote;
  const qt = new Set(tokens(q)); const score = x => tokens(x).filter(w => qt.has(w)).length;
  const best = ss.slice().sort((a, b) => score(b) - score(a))[0];
  if (STACKY(best)) return `${p.one} Stack: ${best}`;
  return /^[A-Z][a-z]+:\s/.test(best) && ss.length > 1 ? quote : best;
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
  intro: /^\s*(who\s*(is|'s|s)\s+(david|mokdavony|he|this( guy)?|the alien|david mokwunye|plastic-?dude)|who are (you|u)|who am i talking to|tell me (about|more about) (him|yourself|you|david|the alien)|(tell|talk) me about him|introduce (yourself|him)|what (does|do) (he|you|david) do( for a living)?|what is (he|david)|what('s| is) (his|your) (story|background|deal)|about( (him|you|david|me))?|summary|summari[sz]e (him|david|this)|bio|elevator pitch|tl;?dr|give me the (summary|rundown|short version)|in (one|a few) (line|sentence)s?)\s*[?.!]*\s*$/i,
  hire: /(why (should|would|do) (i|we|anyone|you) (hire|choose|pick|work with)|why hire|what makes (him|you) (different|special|stand out)|sell (me|him|yourself)|convince me|pitch (me|yourself)|why (him|you)\b)/i,
  strengths: /(is (he|david) (good|any good|legit|worth it|talented|skilled)\s*[?.!]*\s*$|what('s| is| are) (he|you|david|his|your) (best|good|great|strongest) at|what (is|are) (his|your) (strength|strengths|superpower)|(his|your) strengths?|what (does|do) (he|you) do best|what('s| is) he really good at)/i,
  skills: /^\s*(what are |list |show me )?(his|your|david'?s)? ?(skills|skill ?set|tech ?skills|abilities|expertise|competencies)\s*[?.!]*\s*$|what (skills|can (he|you) do)\b|what is (he|david) skilled in/i,
  weak: /(weakness|weaknesses|weak (spot|point)|gaps?\b|shortcoming|limitation|downside|what can'?t (he|you)|what (can|does) (he|you) not|red flags?|cons\b)/i,
  exp: /(how much experience|how many years|how long (has|have) (he|you|david)|years of experience|how experienced|is (he|david) (junior|senior|mid)|(junior|senior) or|work experience|track record|has (he|david) worked (anywhere|for)|previous (job|jobs|employer))/i,
  avail: /(available|availability|open to (work|offers|roles|opportunities)|full[- ]?time|part[- ]?time|freelance|contract work|internship|looking for (work|a job|a role)|can (he|you) start|notice period|rates?\b|how much (does|do) (he|you) charge)/i,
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
  if (RX.intro.test(q)) return intro(q);
  if (RX.hire.test(q)) return hire();
  if (RX.weak.test(q) && !pr.length) return weak();
  if (RX.exp.test(q) && !pr.length && !sk.length) return experience();
  if (RX.avail.test(q) && !RX.can.test(q) && !pr.length) return avail();
  if (RX.strengths.test(q) && !pr.length && !sk.length) return strengths();
  if (/\b(education|degree|university|school|college|studies|study|student|graduat\w*|course)\b/i.test(q) && !pr.length) return where(q);
  if (RX.skills.test(q) && !/\btree\b/i.test(q)) return skillset();
  if (RX.contact.test(q) && !RX.can.test(q)) return contact();
  if (/meaning of life|purpose of life/i.test(q)) return { kind: 'life', lead: '42 is taken. Mine is shorter: take what is negative and turn it into something positive.', body: ['That is the 999 way, from the dedication in the credits. Everything on this page was built in that spirit, mostly late at night.'], cards: [], go: 'in-memory', topics: [], follow: SUGGEST.slice(0, 3) };
  if (RX.joke.test(q)) return { kind: 'joke', lead: 'A joke from Uranus:', body: ['Why did the alien commit every frame hash? Because on my planet, "it worked on my machine" is a crime against the determinism trace.'], cards: [card('coinkit')], topics: [], follow: ['What is Coin Kit?'] };
  if (RX.where.test(q) && !sk.length && !pr.length) return where(q);
  if (RX.stats.test(q) && !pr.length && (!sk.length || /language|stack|how many|number/i.test(q))) return stats(q);
  if (RX.code.test(q) && !sk.length && !pr.length) return code();
  if (RX.best.test(q)) return best(q, sk, pr);
  if (pr.length && (!sk.length || !RX.can.test(q))) return about(pr, q);
  if (sk.length) return capability(q, sk, pr);
  if (RX.what.test(q)) return overview();
  if (RX.uranus.test(q)) return { kind: 'uranus', lead: 'Uranus rolls on its side, 98° tilted. The sky on this page lights the pole the Sun really lights today.', body: ['That is the only claim about space I will make. Everything else I know is about what David builds.'], cards: [card('portfolio', bestQuote('portfolio', 'uranus sub-solar latitude orbital elements'))], topics: [], follow: SUGGEST.slice(0, 2) };
  return fallback(q);
}

export const SUGGEST = ['Who is David?', 'Can he build multiplayer?', "What's his best AI work?", 'Does he know Python?', 'What is GOLIATH?', 'Can he ship a product end to end?', 'Has he used WebGL?', 'What is MoneyWey?', 'How do I hire him?'];

// ---------- who he is: composed from the profile and his three strongest exhibits ----------
const STAR = ['flow', 'stitch', 'autowood'];
const starCards = () => [card('flow', 'Online rooms with full rollback netcode: a deterministic fixed-step simulation on both peers, 2-frame input delay, up to 7 rollback frames, and a host checksum every 30 frames.'),
  card('stitch', P.get('stitch').one), card('autowood', P.get('autowood').one)].filter(Boolean);
const liveN = () => D.projects.filter(p => /^live/.test(p.status)).length;
const REACH = 'Reach me at github.com/plastic-dude, or seal an encrypted message at TX-09.';
function intro(q) {
  const you = /\b(you|yourself|u)\b/i.test(q) && !/\b(he|him|his|david)\b/i.test(q);
  return { kind: 'intro', lead: you || !/^\s*(who|tell)\b/i.test(q) ? 'I\'m Alien. Humans call me David Mokwunye: a builder from Nigeria who ships.' : 'That\'s me. I\'m Alien; humans call me David Mokwunye, a builder from Nigeria who ships.',
    body: ['I study at Abia State University in Uturu and build three kinds of things: real-time browser games like Flow Arena, an elemental 1v1 fighter in three.js with rollback netcode; AI agents, like AutoWood Studio, a film studio an agent can run end to end; and products people use, like Stitch & Scale, knitwear grading exact to the stitch.',
      `${liveN()} of my builds are live today. ${REACH}`],
    cardsLead: starCards()[0], cards: starCards().slice(1), go: 'ex-flow', topics: ['intro', ...STAR], follow: ["What's his best AI work?", 'Can he build multiplayer?', 'Paste a job description to check the fit'] };
}
function hire() {
  return { kind: 'hire', lead: 'Because I ship, and I can prove every claim on this page.',
    body: [`Flow Arena is a live multiplayer fighter with rollback netcode; Stitch & Scale is a live product that grades knitwear exact to the stitch; AutoWood Studio lets an AI agent make a film end to end on an ordinary CPU. ${liveN()} builds are live, ${D.stats.repos} repositories in ${D.stats.months} months.`,
      `I work across games, AI agents and full products, in TypeScript, JavaScript and Python. Paste your job description and I will score the fit requirement by requirement, gaps included. ${REACH}`],
    cardsLead: starCards()[0], cards: starCards().slice(1), go: 'ex-flow', topics: ['hiring', ...STAR], follow: ['Paste a job description to check the fit', 'What are his weaknesses?', 'How do I hire him?'] };
}
function strengths() {
  return { kind: 'strengths', lead: 'Real-time systems, AI agents, and shipping products that are exact.',
    body: ['Real-time: Flow Arena runs a deterministic 60 fps simulation with rollback netcode over WebRTC. Agents: AutoWood Studio and GOLIATH III give AI agents a pipeline and a memory to work with. Exactness: Stitch & Scale grades one size into nine, exact to the stitch, and it is live.'],
    cardsLead: starCards()[0], cards: starCards().slice(1), go: 'ex-flow', topics: STAR, follow: ['What are his skills?', 'Can he build multiplayer?', 'Who is David?'] };
}
function skillset() {
  const count = new Map(); D.projects.forEach(p => p.skills.slice(0, 4).forEach(s => count.set(s, (count.get(s) || 0) + p.weight)));
  const top = ['games', 'multiplayer', 'ai', 'film', 'product', 'backend'].filter(s => SK[s] && count.has(s));
  const body = top.map(s => { const pr = proof(s, SK[s].label).slice(0, 2).map(x => P.get(x.id).name); return `${cap(SK[s].label)}: ${list(pr)}.`; });
  body.push(`Languages by code: ${list(D.stats.langs.slice(0, 3).map(l => l[0]))}, plus GDScript for Godot.`);
  return { kind: 'skills', lead: 'What I can prove with shipped work, strongest first:', body,
    cards: starCards(), go: 'ex-flow', topics: top, follow: ['Does he know Python?', 'Can he build multiplayer?', 'Paste a job description to check the fit'] };
}
function weak() {
  return { kind: 'weak', lead: 'Gaps I will not hide.',
    body: ['No Unity, Unreal or C++ in my repositories: I ship games on three.js and Godot 4.', `No years of industry employment to point at: I have been shipping on GitHub since ${fmtMonth(D.stats.first)}, and my degree at Abia State University is in progress.`, 'Most product source is sealed, so those are judged by what is live; the public repositories are open to read.'],
    cards: [card('flow'), card('moneywey')].filter(Boolean), topics: ['hiring'], follow: ['Why should I hire him?', 'How much experience does he have?', 'Is his code open source?'] };
}
function experience() {
  return { kind: 'exp', lead: `Six months of shipping, measured: ${D.stats.repos} repositories since ${fmtMonth(D.stats.first)}, ${liveN()} of them live.`.replace('Six', cap(['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'][D.stats.months] || String(D.stats.months))),
    body: ['This page lists no past employer. I am a student at Abia State University, and the experience is the work itself: a live multiplayer fighter, a live product for knitwear designers, tools students in Uturu use, and fleets of AI agents run under written protocols.'],
    cardsLead: starCards()[0], cards: starCards().slice(1), go: 'mission', topics: ['hiring'], follow: ['What are his weaknesses?', "What's his best project?", 'Paste a job description to check the fit'] };
}
function avail() {
  return { kind: 'avail', lead: 'Ask him directly: this page does not publish a calendar or rates.',
    body: ['The verified frequency is github.com/plastic-dude, or seal an encrypted message at TX-09. I work remote on WAT (UTC+1), alongside my studies at Abia State University in Uturu.'],
    cards: [], go: 'contact', topics: ['contact'], follow: ['Why should I hire him?', 'Paste a job description to check the fit'] };
}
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
function where(q = '') {
  const edu = /\b(education|degree|university|school|college|studies|study|student|graduat\w*|course)\b/i.test(q);
  return { kind: 'where', lead: edu ? 'I am a student at Abia State University (ABSU) in Uturu, Nigeria; the degree is in progress.' : 'Uturu, Abia State, Nigeria. I study at Abia State University (ABSU).',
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
  const hits = [['fact'], ['readme', 'page']].flatMap(kinds => search(qs, { only: [p.id], k: 3, kinds }).map(r => doc(r.i).t)).filter(t => !t.startsWith(p.name + ':') && !t.includes(p.one.slice(0, 40)) && prose(t));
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
  const n = ranked.length, open = /^\s*(what|which|show|list|tell|how)\b/i.test(q);
  const lead = open ? (n >= 3 ? `${n} of my builds prove ${S.label}. The strongest is ${P.get(top[0].id).name}.` : n === 2 ? `Two builds prove ${S.label}: ${P.get(top[0].id).name} and ${P.get(top[1].id).name}.` : `One build proves ${S.label}: ${P.get(top[0].id).name}.`)
    : n >= 3
    ? pick([`Yes. ${n} of my builds prove ${S.label}.`, `Affirmative: ${S.label}, in ${n} of my builds.`, `Yes, and I can prove it ${n} times.`])
    : n === 2 ? `Yes. Twice, properly: ${P.get(top[0].id).name} and ${P.get(top[1].id).name}.` : `Yes, once and properly: ${P.get(top[0].id).name}.`;
  const p0 = P.get(top[0].id);
  const q0 = bestQuote(p0.id, q + ' ' + S.pats.slice(0, 30).join(' '));
  const body = [open ? `${p0.name}: ${focus(q0, q, p0)}` : `The strongest proof is ${p0.name}: ${focus(q0, q, p0)}`];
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
  const near = search(q, { k: 8 }).filter(r => prose(doc(r.i).t)).slice(0, 3);
  return { kind: 'unknown', lead: `Not that I can prove. Nothing in my READMEs shows ${label}.`, body: ['I only claim what my repositories say. ' + (near.length ? 'The nearest thing in my notes:' : 'Ask me about film, games, AI agents, tools for Uturu, or paste a job description.')],
    cards: near.slice(0, 2).map(r => card(doc(r.i).p, doc(r.i).t)).filter(Boolean), topics: [], follow: SUGGEST.slice(0, 3) };
}
function fallback(q) {
  const raw = norm(q).split(/[^a-z0-9+#]+/).filter(w => w.length > 2 && !tokens(w).every(t => VOC.has(t)) && tokens(w).length);
  const qt = tokens(q), known = qt.filter(w => VOC.has(w)), unknown = raw;
  const hits = search(q, { k: 12 }).filter(r => prose(doc(r.i).t)).slice(0, 6);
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
const TITLE = /^[^.,:;]{0,48}\b(developer|engineer|designer|architect|lead|intern|manager|programmer|artist)s?\b(\s*[-–|]\s*[^.:;]{0,30}|\s*\([^)]{0,40}\))?[^.,:;]{0,24}$/i;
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
    else if (r.so && /english/i.test(r.l)) { status = 'strong'; w = .5; say = 'English is my working language: every README, protocol and page here is written in it.'; }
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
