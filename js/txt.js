// The alien as plain text: the source of david.txt (with ANSI colour, written by tools/build-txt.mjs)
// and of the terminal's `curl` (without). Projects are one line each; only public repositories link.
import { REPOS } from './data.js';
import { MEMORIAL, wrap } from './memorial.js';

const SITE = 'https://plastic-dude.github.io/david-mokwunye-portfolio/';
const PROJECTS = [
  ['AutoWood Studio', 'a film studio an AI agent can run: Fountain script to Blender/Remotion render to QA, on a CPU'],
  ['Old Brain', 'same brain, 40,000 years apart: a cave-painted Shorts engine'],
  ['Coin Kit', 'faceless true-story Shorts: bean characters, PS2 look, seeded chunk renders'],
  ['Shotcraft', 'deterministic camera, lens and character-motion engine'],
  ['Flow Arena', 'elemental 1v1 browser fighter, three.js, integer frame data at 60 fps'],
  ['Skyrush', 'free-to-play crash game with a provably fair round (SHA-256 commit, SHA-512 reveal)'],
  ['Meridian Aces', 'cinematic jet combat in Godot 4: Mission 1, First Light'],
  ['Monkey Post', 'Lagos street football in three.js: paced posts, no crossbar, phones as controllers'],
  ['Stitch & Scale', 'knitwear grading XS to 5XL from one gauge, local-first'],
  ['Terrafide', 'deforestation-free cocoa: walked plots, Farm Passports sealed with SHA-256'],
  ['GOLIATH III', 'a personal student OS with a brain-like memory'],
  ['Campus Market', 'a street, not a feed: numbered stalls, stamped order slips on WhatsApp'],
  ['Ocha', 'a laundry OS for students: pack a virtual bag, get a real bag tag'],
  ['Festive Greetings', 'interactive greeting cards sent on WhatsApp'],
  ['The Archive', 'an ebook storefront as a living CSS 3D bookshelf'],
  ['Dealer-seal', 'a private signing desk with a hash-chained audit trail'],
  ['Ledger OS', 'an explainable credit ledger'],
  ['MoneyWey', 'one search across Nigeria\'s dormant-account, unclaimed-dividend and pension lists'],
  ['Unburden', 'closes nagging open loops: relief sprints, hidden costs, unblocker scripts'],
  ['AiAware', 'MCP server that lets AI coding tools feel the machine they run on'],
  ['EMLUX', 'protocols, lanes and quality gates for fleets of AI agents'],
  ['Alienus', 'his own AI assistant on Telegram: quota-true model routing, a memory he controls'],
];

export function transmission(ansi = false) {
  const c = (code, s) => (ansi ? `\x1b[${code}m${s}\x1b[0m` : s);
  const lime = s => c('1;38;5;154', s), cyan = s => c('38;5;116', s), dim = s => c('38;5;245', s), ura = s => c('38;5;80', s);
  const art = [
    ura('            .-""""-.            ') + dim('        _.---._'),
    ura('           /  .--.  \\           ') + dim('     .-\'  ___  \'-.'),
    ura('          |  ( ') + lime('0  0') + ura(')|          ') + dim('   /   .\'   \'.   \\'),
    ura('           \\  \'--\'  /           ') + dim('  |---(  ') + cyan('URANUS') + dim(' )---|'),
    ura("            '-.__.-'            ") + dim('   \\   \'.___.\'   /'),
    ura('              /  \\              ') + dim("     '-._____.-'"),
  ];
  const pub = REPOS.filter(r => !r.p && r.u && r.u.startsWith('https://github.com/')).map(r => ({ n: r.n, u: r.u, d: r.d }));
  pub.push({ n: 'david-mokwunye-portfolio', u: 'https://github.com/plastic-dude/david-mokwunye-portfolio', d: 'This field station.' });
  const w = Math.max(...PROJECTS.map(p => p[0].length));
  return [
    '', ...art, '',
    lime('INCOMING TRANSMISSION · URANUS ▸ EARTH'),
    `${c(1, 'David Mokwunye')} ${dim('· David the Alien · MOKDAVONY · plastic-dude')}`,
    'Student at Abia State University, Uturu, Nigeria. Claims residence on Uranus.',
    'Came to study humans, so he built the things they use.', '',
    cyan('ARTEFACTS'),
    ...PROJECTS.map(([n, d]) => `  ${lime('▸')} ${n.padEnd(w)}  ${d}`), '',
    cyan('PUBLIC REPOSITORIES') + dim('  (private ones are described, never linked)'),
    ...pub.map(r => `  ${r.u}`), '',
    cyan('CHANNELS'),
    `  site     ${SITE}`,
    `  lite     ${SITE}lite.html`,
    '  github   https://github.com/plastic-dude',
    `  sealed   ${SITE}#contact  ${dim('(encrypted on your device, read in Uturu)')}`, '',
    cyan('SOUNDTRACK'),
    '  Jarad Anthony Higgins (Juice WRLD 🧃) · Forever (Left You), prod. TyMadeIt · Empty Out Your Pockets', '',
    cyan(MEMORIAL.k),
    `  ${c(1, MEMORIAL.name)}`, `  ${dim(MEMORIAL.dates)}`, '',
    ...wrap(MEMORIAL.text, 72).map(l => `  ${l}`), '',
    `  ${MEMORIAL.sign}`, '',
    dim('Transmission ends. No trackers were harmed in the making of this file.'), '',
  ].join('\n');
}
