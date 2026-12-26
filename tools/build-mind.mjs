// Bakes the knowledge Ask the alien answers from into js/mind-data.js. Run from the repository root:
//   node tools/build-mind.mjs            (fetches the public READMEs with curl; offline it keeps going without them)
// Sources, all of them David's own words:
//   1. tools/mind-src.json: curated profile, skill lexicon and per-project facts, lifted from each repo's README
//      (private repos are described there, never linked)
//   2. index.html: every exhibit, bench, card and field note on the page, with the id it lives under
//   3. the READMEs of his public repositories (public text only)
//   4. js/data.js: one line per repository in the galaxy
// The index is BM25 over stemmed terms (js/mind-text.js, shared with the page): vocabulary, inverse document
// frequencies and a sparse term vector per passage, so the page never re-indexes anything.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tokens, norm } from '../js/mind-text.js';
import { REPOS, LANGS } from '../js/data.js';
import { MISSION } from '../js/wave-data.js';

const root = new URL('../', import.meta.url);
const src = JSON.parse(readFileSync(new URL('tools/mind-src.json', root), 'utf8'));
const html = readFileSync(new URL('index.html', root), 'utf8');
const docs = [];
const add = (t, o) => { t = clean(t); if (t.length < 24 || docs.some(d => d.t === t)) return; docs.push({ t, ...o }); };
const ent = s => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&[a-z]+;/g, ' ');
const strip = s => ent(s.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' '));
function clean(t) { return t.replace(/\s+/g, ' ').replace(/\s([.,;:!?])/g, '$1').replace(/^Field note\s*/, '').replace(/\.{2,}/g, '.').replace(/([.!?])"\./g, '$1"').trim(); }
// sentences, packed into passages of at most ~260 characters
function passages(text) {
  const s = clean(text).split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/);
  const out = []; let cur = '';
  for (const x of s) { if ((cur + ' ' + x).length > 260 && cur) { out.push(cur); cur = x; } else cur = cur ? cur + ' ' + x : x; }
  if (cur) out.push(cur);
  return out;
}
const byName = new Map(src.projects.map(p => [p.name.toLowerCase(), p.id]));
const byAnchor = new Map(); src.projects.forEach(p => { if (!byAnchor.has(p.anchor)) byAnchor.set(p.anchor, p.id); });
// each bench is a working miniature of one product's rule
Object.entries({ 'bench-qa': 'autowood', 'bench-beanset': 'shotcraft', 'bench-duel': 'flow', 'bench-swatch': 'stitch', 'bench-brain': 'goliath', 'bench-chunks': 'coinkit', 'bench-chain': 'dealer', 'bench-skyrush': 'skyrush', 'bench-moneywey': 'moneywey' }).forEach(([a, p]) => byAnchor.set(a, p));

// ---- 1. curated facts
for (const p of src.projects) {
  add(`${p.name}: ${p.one}`, { p: p.id, a: p.anchor, k: 'one' });
  p.facts.forEach(f => add(f, { p: p.id, a: p.anchor, k: 'fact' }));
}
src.faq.forEach(f => add(f.a, { p: null, a: 'top', k: 'faq' }));

// ---- 2. the page itself: each block under its own id; field notes and plaques are the richest text
function blocks(re) { const out = []; let m; while ((m = re.exec(html))) out.push(m); return out; }
for (const m of blocks(/<(article|div) class="(?:ex|bench)[^"]*" id="([^"]+)"[\s\S]*?<\/\1>\s*(?=<!--|<article|<div class="(?:ex|bench|also)|<\/section)/g)) {
  const id = m[2], p = byAnchor.get(id) || null;
  const note = /<aside class="ex-note">([\s\S]*?)<\/aside>/.exec(m[0]);
  const copy = /<div class="bench-copy">([\s\S]*?)<\/div>/.exec(m[0]);
  for (const part of [note?.[1], copy?.[1]]) if (part) passages(strip(part.replace(/<li>/g, '. <li>'))).forEach(t => add(t, { p, a: id, k: 'page' }));
}
// also-cards, hive minis
for (const m of blocks(/<li class="also-card[^"]*">([\s\S]*?)<\/li>/g)) {
  const name = strip(/<h4>([\s\S]*?)<\/h4>/.exec(m[1])?.[1] || '').trim();
  const body = strip((/<p>([\s\S]*?)<\/p>/.exec(m[1])?.[1]) || '');
  add(`${name}: ${body}`, { p: byName.get(name.toLowerCase()) || null, a: 'also', k: 'page' });
}
for (const m of blocks(/<article class="mini">([\s\S]*?)<\/article>/g)) {
  const name = strip(/<h3>([\s\S]*?)<\/h3>/.exec(m[1])?.[1] || '').replace(/public.*$/, '').trim();
  passages(strip(m[1])).forEach(t => add(t, { p: byName.get(name.toLowerCase()) || null, a: 'hive', k: 'page' }));
}
// chapter heads and the laws
for (const m of blocks(/<section class="chapter[^"]*" id="([^"]+)"[\s\S]*?<header class="ch-head">([\s\S]*?)<\/header>/g)) add(strip(m[2]), { p: null, a: m[1], k: 'page' });
for (const m of blocks(/<li><b class="law-t">([\s\S]*?)<\/b><span>([\s\S]*?)<\/span><\/li>/g)) add(`${strip(m[1])} (a rule from ${strip(m[2])})`, { p: byName.get(strip(m[2]).toLowerCase()) || null, a: 'law', k: 'law' });

// ---- 3. public READMEs (public text only; skipped quietly when offline)
function readme(repo) {
  try { return execFileSync('curl', ['-sf', '-H', 'Accept: application/vnd.github.raw', `https://api.github.com/repos/plastic-dude/${repo}/readme`], { encoding: 'utf8', timeout: 20000 }); }
  catch { return ''; }
}
let fetched = 0;
const CODEY = /(\.py\b|\.sh\b|\.mjs\b|\bnpx?\b|\bpip\b|--\w|\$ |\bcd |\.json\b|\.ya?ml\b|=>|\(\)|\bimport\b|\bexport\b)/;
for (const p of src.projects.filter(p => p.repo && p.repo.includes('github.com/plastic-dude/') && p.id !== 'portfolio')) {
  const name = p.repo.split('/').pop(); const md = readme(name); if (!md) continue; fetched++;
  const text = md.replace(/```[\s\S]*?```/g, ' ').replace(/<[^>]+>/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*\|?\s*-{3,}.*$/gm, ' ').replace(/^#+\s*(.*)$/gm, '$1.').replace(/[*_`>|]/g, ' ');
  text.split(/\n\s*\n|\n\s*[-•]\s+/).forEach(par => passages(par).forEach(t => { if (t.length < 600 && !CODEY.test(t) && (t.match(/\//g) || []).length < 3) add(t, { p: p.id, a: p.anchor, k: 'readme' }); }));
}
// ---- 4. one line per repository
for (const r of REPOS) add(`${r.n}: ${r.d}`, { p: byName.get(r.n.toLowerCase()) || null, a: 'galaxy', k: 'repo' });

// ---- index
const vocab = new Map(); const df = [];
const vecs = docs.map(d => {
  const tf = new Map(); const tk = tokens(d.t);
  tk.forEach(w => tf.set(w, (tf.get(w) || 0) + 1));
  d.n = tk.length;
  const v = [];
  tf.forEach((c, w) => { let i = vocab.get(w); if (i === undefined) { i = vocab.size; vocab.set(w, i); df[i] = 0; } df[i]++; v.push(i, c); });
  return v;
});
const N = docs.length, avgdl = docs.reduce((a, d) => a + d.n, 0) / N;
const idf = df.map(n => +Math.log(1 + (N - n + .5) / (n + .5)).toFixed(3));
const skills = {};
for (const [id, s] of Object.entries(src.skills)) skills[id] = { label: s.label, pats: [...new Set(s.words.map(w => tokens(w, false).join(' ')).filter(Boolean))] };
const projects = src.projects.map(({ facts, ...p }) => ({ ...p, n: facts.length }));
const langs = Object.entries(LANGS).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [k, v]);
const stats = { repos: REPOS.length, public: REPOS.filter(r => !r.p).length, months: [...new Set(MISSION.map(m => m.day.slice(0, 7)))].length, first: MISSION[0]?.day, langs };
const out = { v: 4, built: new Date().toISOString().slice(0, 10), profile: src.profile, skills, projects, stats,
  vocab: [...vocab.keys()], idf, avgdl: +avgdl.toFixed(2),
  docs: docs.map((d, i) => [d.t, d.p, d.a, d.k, d.n, vecs[i]]) };
const js = `// Generated by tools/build-mind.mjs on ${out.built}: the knowledge Ask the alien answers from.\n// ${docs.length} passages from his READMEs, this page and the repo list; BM25 over ${vocab.size} stemmed terms. Do not edit by hand.\nexport default ${JSON.stringify(out)};\n`;
writeFileSync(new URL('js/mind-data.js', root), js);
console.log(`mind-data.js: ${docs.length} passages, ${vocab.size} terms, ${fetched} public READMEs, ${(js.length / 1024).toFixed(1)} KB`);
