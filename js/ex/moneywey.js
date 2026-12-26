// MoneyWey (Artefact 14): its search rule as a working miniature, on SYNTHETIC names (none of these come
// from any published list). As in its README: names are normalised (case, spacing, titles like MR/MRS/DR
// dropped), word order stops mattering ("Emmanuel Omeje" finds "OMEJE, EMMANUEL"), records live in shards
// keyed by the first two letters of each name word (the busiest prefixes split by three, like ade.json),
// the page fetches only the one shard a search needs, and estates of late holders are tagged.
import { $ } from '../core.js';

const TITLES = new Set(['MR', 'MRS', 'MS', 'MISS', 'DR', 'PROF', 'CHIEF', 'ALHAJI', 'ALHAJA', 'ENGR', 'BARR', 'HON', 'SIR', 'LADY', 'PASTOR', 'REV', 'MADAM', 'MASTER']);
const ESTATE = /\b(ESTATE OF|EST OF|\(DECD\)|DEC D|ADMOR)\b/;
// [name as a list would print it, kind, category: I personal · C business · E estate]
const SYN = [
  ['OMEJE, EMMANUEL C.', 'bank', 'I'], ['OMEJE EMMANUEL', 'dividend', 'I'], ['EMMANUEL, OMEJE IFEANYI', 'pension', 'I'],
  ['ADEYEMI, FOLASADE O.', 'bank', 'I'], ['ADEYEMI FOLASADE', 'pension', 'I'], ['ESTATE OF NWOSU, PETER A.', 'dividend', 'E'],
  ['OKAFOR CHINEDU', 'bank', 'I'], ['BELLO, IBRAHIM M.', 'pension', 'I'], ['UTURU FASHION VENTURES', 'bank', 'C'],
  ['ADEBAYO, KEHINDE', 'dividend', 'I'], ['EZE, NGOZI (DECD)', 'bank', 'E'], ['MOKWUNYE ALIEN, D.', 'dividend', 'I'],
];
const ROUTE = { bank: 'Dormant account · contact the bank (branch named on the list)', dividend: 'Unclaimed dividend · the registrar named on the list, plus the SEC non-mandated dividends search', pension: 'Uncredited pension · the PFA named on the list, with your RSA PIN' };
const norm = s => s.toUpperCase().replace(ESTATE, ' ').replace(/[^A-Z\s-]/g, ' ').split(/\s+/).filter(w => w.length > 1 && !TITLES.has(w));
const shard = w => (w.toLowerCase().startsWith('ade') ? w.slice(0, 3) : w.slice(0, 2)).toLowerCase() + '.json';

export default function moneywey(ex) {
  const q = $('#mw-q', ex), steps = $('#mw-steps', ex), hits = $('#mw-hits', ex);
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function run() {
    const raw = q.value.trim();
    if (!raw) { steps.innerHTML = '<li>Type a name above.</li>'; hits.innerHTML = ''; return; }
    const dropped = raw.toUpperCase().split(/[\s,.]+/).filter(w => TITLES.has(w));
    const words = norm(raw);
    if (!words.length) { steps.innerHTML = '<li>Only titles there. A name, please.</li>'; hits.innerHTML = ''; return; }
    const shards = [...new Set(words.map(shard))];
    steps.innerHTML = [
      `Normalised: <code>${esc(words.join(' '))}</code>${dropped.length ? ` (dropped ${esc(dropped.join(', '))})` : ''}`,
      `Word order ignored: <code>${esc([...words].sort().join(' · '))}</code>`,
      `Shards that hold it: ${shards.map(s => `<code>${s}</code>`).join(' ')}. The page fetches one of them, never the whole list.`,
    ].map(l => `<li>${l}</li>`).join('');
    const found = SYN.filter(([n]) => { const w = norm(n); return words.every(x => w.some(y => y.startsWith(x))); });
    hits.innerHTML = '<li class="syn" style="display:block;background:none;padding:0">Synthetic names, not from any published list</li>' + (found.length
      ? found.map(([n, k, c]) => `<li${c === 'E' ? ' class="estate"' : ''}><b>${esc(n)}</b><span>${c === 'C' ? 'business' : c === 'E' ? 'estate · next-of-kin route' : 'personal'}</span><small>${ROUTE[k]}</small></li>`).join('')
      : '<li class="none"><b>No match in this miniature.</b><small>The real search checks 1,409,983 names. A match is a lead: always confirm with the institution.</small></li>');
  }
  let t = 0; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 120); });
  run();
}
