// Rebake js/wave-data.js from the GitHub API, in the same format, so the page itself never fetches.
//   node tools/rebake.mjs            (from the repository root; Node 18+)
// Token: REBAKE_TOKEN (a fine-grained PAT that can read David's private repos, so private repositories
// are counted too) or else GITHUB_TOKEN (public repositories only; private entries keep their last
// baked values). With no token at all it still runs against the public API, slowly rate-limited.
// The roster is the one already baked: only repositories the galaxy shows. Curated fields (theme t,
// description d) are kept; day, privacy, link, bytes, top language, the spectrum and the commit pulse
// are refreshed. Vendored code a repository does not own is left out (EXCLUDE). It also refreshes the
// no-JavaScript copy of the mission log in index.html. Writes nothing when nothing changed.
import { readFileSync, writeFileSync } from 'node:fs';

const OWNER = 'plastic-dude';
const ROOT = new URL('../', import.meta.url);
const FILE = new URL('js/wave-data.js', ROOT), HTML = new URL('index.html', ROOT);
const EXCLUDE = { 'graphify-chatmem': ['Python'] }; // Graphify itself, vendored
const WEEKS = 16;
const TOKEN = process.env.REBAKE_TOKEN || process.env.GITHUB_TOKEN || '';
const H = { 'User-Agent': 'mokdavony-rebake', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) };

async function gh(path) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(`https://api.github.com${path}`, { headers: H });
    if (r.status === 404 || r.status === 409 || r.status === 403 && !r.headers.get('x-ratelimit-remaining')) return null;
    if (r.status === 202 || r.status >= 500) { await new Promise(s => setTimeout(s, 1500 * (attempt + 1))); continue; }
    if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
    return r.json();
  }
  return null;
}
// GitHub gives ISO 8601. (Some proxies rewrite it as "Tue 2026-12-22 8:21 AM WAT (UTC+01:00)"; read both.)
function toDate(v) {
  if (/^\d{4}-\d\d-\d\dT/.test(v)) return new Date(v);
  const m = String(v).match(/(\d{4}-\d\d-\d\d) (\d+):(\d\d) (AM|PM) .*\(UTC([+-]\d\d):(\d\d)\)/);
  if (!m) return new Date(NaN);
  let h = +m[2] % 12; if (m[4] === 'PM') h += 12;
  return new Date(`${m[1]}T${String(h).padStart(2, '0')}:${m[3]}:00${m[5]}:${m[6]}`);
}
const day = v => toDate(v).toISOString().slice(0, 10);

const src = readFileSync(FILE, 'utf8');
const grab = name => JSON.parse(src.match(new RegExp(`export const ${name} = (\\[.*?\\]);\\n`, 's'))[1]);
const old = grab('MISSION');
const now = new Date(), today = now.toISOString().slice(0, 10);
const since = new Date(now.getTime() - WEEKS * 7 * 864e5);
const pulse = new Array(WEEKS).fill(0);
const spectrum = new Map();
let reached = 0;

const mission = [];
for (const e of old) {
  const repo = await gh(`/repos/${OWNER}/${encodeURIComponent(e.n)}`);
  if (!repo) { mission.push(e); continue; } // private without a token, or gone: keep the last bake
  reached++;
  const langs = (await gh(`/repos/${OWNER}/${encodeURIComponent(e.n)}/languages`)) || {};
  for (const x of EXCLUDE[e.n] || []) delete langs[x];
  const sorted = Object.entries(langs).sort((a, b) => b[1] - a[1]);
  sorted.forEach(([k, v]) => spectrum.set(k, (spectrum.get(k) || 0) + v));
  mission.push({ n: e.n, day: day(repo.created_at), t: e.t, p: !!repo.private, u: repo.private ? null : (e.u || repo.html_url), d: e.d, b: sorted.reduce((a, [, v]) => a + v, 0), l: sorted[0]?.[0] || '' });
  // the commit pulse: commits on the default branch per week, oldest week first
  for (let page = 1; page <= 10; page++) {
    const list = await gh(`/repos/${OWNER}/${encodeURIComponent(e.n)}/commits?since=${since.toISOString()}&per_page=100&page=${page}`);
    if (!Array.isArray(list) || !list.length) break;
    for (const c of list) {
      const t = toDate(c.commit?.committer?.date || c.commit?.author?.date).getTime();
      const w = WEEKS - 1 - Math.floor((now.getTime() - t) / (7 * 864e5));
      if (w >= 0 && w < WEEKS) pulse[w]++;
    }
    if (list.length < 100) break;
  }
}
// repositories that could not be read keep their bytes in the spectrum only if every one was read before;
// with a public-only token the spectrum would shrink, so keep the old one in that case
const complete = reached === old.length;
const SPECTRUM = complete ? [...spectrum.entries()].sort((a, b) => b[1] - a[1]) : grab('SPECTRUM');
let PULSE;
try { PULSE = complete ? { to: today, weeks: pulse } : JSON.parse(src.match(/export const PULSE = (\{.*?\});\n/s)[1]); } catch { PULSE = { to: today, weeks: pulse }; }

const head = `// Baked from the GitHub API on ${today} (no request leaves the page). Only repositories the
// galaxy already shows; private ones are counted and named, never linked. Bytes are GitHub's
// language stats; vendored code that a repo does not own is left out.
`;
const body = `export const MISSION = ${JSON.stringify(mission)};\nexport const SPECTRUM = ${JSON.stringify(SPECTRUM)};\n`;
const pulseLine = `// Commits per week across these repositories, the ${WEEKS} weeks up to the bake (the soundtrack's drums).\nexport const PULSE = ${JSON.stringify(PULSE)};\n`;
const next = head + body + pulseLine;
const strip = s => s.replace(/^\/\/ Baked from the GitHub API on .*\n/, '').replace(/"to":"[\d-]+",/, '');
if (strip(next) === strip(src)) { console.log(`unchanged (${reached}/${old.length} repositories read)`); process.exit(0); }
writeFileSync(FILE, next);

// the no-JavaScript copy of the mission log
const months = new Map();
for (const r of mission) { const k = r.day.slice(0, 7); const m = months.get(k) || { n: 0, pub: 0 }; m.n++; if (!r.p) m.pub++; months.set(k, m); }
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ol = [...months.entries()].sort().map(([k, m]) => `<li><b>${MN[+k.slice(5) - 1]} ${k.slice(0, 4)}</b> · ${m.n} repositories, ${m.pub} public</li>`).join('');
const tot = SPECTRUM.reduce((a, [, v]) => a + v, 0);
const top = SPECTRUM.slice(0, 6).map(([k, v]) => `<li>${k} ${(v / tot * 100).toFixed(1)}%</li>`).join('');
const rest = SPECTRUM.slice(6).reduce((a, [, v]) => a + v, 0);
let html = readFileSync(HTML, 'utf8');
html = html.replace(/(<ol class="bench-nojs ms-static">)[\s\S]*?(<\/ol>)/, `$1${ol}$2`)
  .replace(/\(last on [^)]*\)/, `(last on ${+today.slice(8)} ${MN[+today.slice(5, 7) - 1]} ${today.slice(0, 4)})`)
  .replace(/(<p class="bench-nojs">Language spectrum:<\/p><ul class="bench-nojs ms-static">)[\s\S]*?(<\/ul>)/, `$1${top}<li>everything else ${(rest / tot * 100).toFixed(1)}%</li>$2`);
writeFileSync(HTML, html);
console.log(`rebaked: ${reached}/${old.length} repositories read, ${PULSE.weeks.reduce((a, b) => a + b, 0)} commits in ${WEEKS} weeks`);
