// Text handling shared by the build (tools/build-mind.mjs, in Node) and the page (js/mind.js):
// one tokenizer and one stemmer, so a word is cut the same way when it is indexed and when it is asked.
export const STOP = new Set(('a an the and or but if then than so of to in on at by for with from as is are was were be been being am do does did done ' +
  'have has had having it its this that these those there here what which who whom whose when where why how can could would should will shall may might must ' +
  'i me my mine we us our you your yours he him his she her they them their about into over under up down out more most very just also not no yes ' +
  'any some each every all both few many much such only own same too s t can\'t don\'t doesn\'t isn\'t one two get got make made use used using via per ' +
  'like etc e g ie eg vs plus able let lets please tell show give know does did really thing things way ways new our ours im ive youre hes shes theyre').split(/\s+/));

// multi-word and punctuated terms become single tokens before splitting
const JOIN = [
  [/three\.js/g, 'threejs'], [/node\.js/g, 'nodejs'], [/next\.js/g, 'nextjs'], [/c\+\+/g, 'cpp'], [/c#/g, 'csharp'], [/ci\s*\/\s*cd/g, 'cicd'],
  [/sha-?256/g, 'sha256'], [/sha-?512/g, 'sha512'], [/real[- ]time/g, 'realtime'], [/peer[- ]to[- ]peer/g, 'p2p'], [/co-op/g, 'coop'],
  [/front[- ]end/g, 'frontend'], [/back[- ]end/g, 'backend'], [/full[- ]stack/g, 'fullstack'], [/end[- ]to[- ]end/g, 'e2e'], [/offline[- ]first/g, 'offline'],
  [/github actions/g, 'githubactions'], [/machine learning/g, 'ml'], [/artificial intelligence/g, 'ai'], [/model context protocol/g, 'mcp'],
  [/web ?audio/g, 'webaudio'], [/web ?crypto/g, 'webcrypto'], [/web ?gl/g, 'webgl'], [/web ?rtc/g, 'webrtc'], [/web ?gpu/g, 'webgpu'], [/server-sent/g, 'sse'],
  [/earth engine/g, 'earthengine'], [/low[- ]end/g, 'lowend'], [/e-?commerce/g, 'ecommerce'], [/multi-?player/g, 'multiplayer'], [/split-screen/g, 'splitscreen'],
  [/ui\s*\/\s*ux/g, 'ux'], [/(\d+)\s*fps/g, 'fps'], [/a11y/g, 'accessibility'], [/gen ?ai/g, 'genai'], [/open[- ]source/g, 'opensource'],
];

// a light stemmer: enough to fold plurals and common endings, never so much that "games" meets "gamer"
export function stem(w) {
  if (w.length <= 3) return w;
  if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + 'y';
  if (/(ss|us|is)$/.test(w)) return w;
  if (/(sses|xes|ches|shes)$/.test(w)) return w.slice(0, -2);
  if (/s$/.test(w) && !/ss$/.test(w)) w = w.slice(0, -1);
  if (/ing$/.test(w) && w.length > 5) { w = w.slice(0, -3); if (/(.)\1$/.test(w) && !/ll$/.test(w)) w = w.slice(0, -1); return w; }
  if (/ed$/.test(w) && w.length > 4) { w = w.slice(0, -2); if (/(.)\1$/.test(w) && !/ll$/.test(w)) w = w.slice(0, -1); return w; }
  if (/ly$/.test(w) && w.length > 5) return w.slice(0, -2);
  return w;
}

export function norm(text) {
  let s = String(text || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  for (const [re, to] of JOIN) s = s.replace(re, to);
  return s.replace(/['’]/g, '');
}

/** words → stems, stop words dropped. keep=true keeps stop words (for phrase checks). */
export function tokens(text, keep = false) {
  const out = [];
  for (const w of norm(text).split(/[^a-z0-9+#]+/)) {
    if (!w || (!keep && STOP.has(w))) continue;
    if (/^\d+$/.test(w) && w.length < 2) continue;
    out.push(stem(w));
  }
  return out;
}

/** character trigrams of a word, for forgiving name matches ("goliat", "stich") */
export function grams(w) {
  const s = `  ${w} `; const g = new Set();
  for (let i = 0; i < s.length - 2; i++) g.add(s.slice(i, i + 3));
  return g;
}
export function similar(a, b) {
  const A = grams(a), B = grams(b); let n = 0;
  A.forEach(x => { if (B.has(x)) n++; });
  return n / Math.max(1, Math.min(A.size, B.size) + Math.abs(A.size - B.size) * .5);
}
