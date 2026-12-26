// The terminal. Real commands, real engines (grading, sha256), no network.
import { $, state, secret, setLowPower, store, lagosNow, sha256, toast, root, SECRETS } from './core.js';
import { REPOS, THEMES, LANGS } from './data.js';
import { vessel, rush } from './aware.js';
import { grade, CYC_BUST_CM, SIZES } from './ex/grading-engine.js';

const box = $('#term'), out = $('#term-out'), form = $('#term-form'), input = $('#term-input');
let history = store.get('termHistory', []), hi = history.length, booted = false, lastFocus = null;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function print(html = '', cls = '') { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; out.append(d); out.scrollTop = out.scrollHeight; }
const line = (t, cls) => print(esc(t), cls);

const FORTUNES = [
  'Claims are not verification.  — emlux-docs-integrity',
  'Audio is the clock.  — AutoWood Studio',
  'Beans, not bodies.  — Shotcraft',
  'A refactor never changes the determinism trace.  — Flow Arena',
  'Your job is not only to execute the script; it is to surprise.  — Shotcraft',
  'Everything obeys spec/. When a tool fights the spec, we change the tool.  — Old Brain',
  'Nothing is ever deleted.  — Goliath',
  'Walked. Screened. Linked. Guaranteed.  — Terrafide',
  'A street, not a feed.  — Campus Market',
  'The bottleneck is not rendering. It is an eye that judges frames.  — Shotcraft',
  'AI becomes aware of what it cannot see.  — AiAware',
];

const EXHIBITS = { ask: 'ask', monkeypost: 'ex-monkeypost', meridian: 'ex-meridian', moneywey: 'ex-moneywey', skyrush: 'bench-skyrush', autowood: 'ex-autowood', oldbrain: 'ex-oldbrain', coin: 'ex-oldbrain', shotcraft: 'ex-shotcraft', flow: 'ex-flow', stitch: 'ex-stitch', emlux: 'ex-stitch', terrafide: 'ex-terrafide', goliath: 'ex-goliath', campus: 'ex-campus', ocha: 'ex-ocha', festive: 'ex-festive', archive: 'ex-archive', also: 'also', hive: 'hive', galaxy: 'galaxy', law: 'law', human: 'human', contact: 'contact' };

const CMDS = {
  help: { d: 'list commands', f() {
    const rows = Object.entries(CMDS).filter(([, v]) => !v.hidden).map(([k, v]) => `<span class="c">${k.padEnd(10)}</span> ${esc(v.d)}`);
    print(rows.join('\n')); print('Some commands are not listed. Aliens keep secrets.', 'm');
  } },
  whoami: { d: 'who are you', f() { line(`specimen #${String(vessel.specimen).padStart(4, '0')} · ${vessel.visits} visit(s) · human (unconfirmed)`); } },
  about: { d: 'who is David', f() { line('David Mokwunye. Also: David the Alien, MOKDAVONY, plastic-dude.\nStudent at Abia State University, Uturu, Nigeria. Claims residence on Uranus.\nBuilds AI agents, film and animation engines from code, browser games and tools for humans.'); } },
  ls: { d: 'list exhibits', f() { line(Object.keys(EXHIBITS).filter((k, i, a) => a.indexOf(k) === i).join('  ')); } },
  open: { d: 'open <exhibit>  (e.g. open shotcraft)', f(a) {
    const id = EXHIBITS[(a[0] || '').toLowerCase()];
    if (!id) return line('usage: open <exhibit>. try `ls`.', 'e');
    close(); location.hash = '#' + id;
  } },
  cat: { d: 'cat <exhibit>  read a plaque', f(a) {
    const id = EXHIBITS[(a[0] || '').toLowerCase()]; const n = id && document.getElementById(id);
    if (!n) return line('cat: no such exhibit. try `ls`.', 'e');
    const p = n.querySelector('.plaque') || n; line(p.innerText.trim().replace(/\n{2,}/g, '\n'));
  } },
  repos: { d: 'list repositories (status · theme)', f(a) {
    const f = (a[0] || '').toLowerCase();
    const rows = REPOS.filter(r => !f || r.t === f || r.n.toLowerCase().includes(f)).map(r => `${r.p ? '🔒' : '🌐'} ${r.n.padEnd(32)} ${THEMES[r.t].name}${r.u ? `  <a href="${esc(r.u)}" rel="noopener">open</a>` : ''}`);
    print(rows.join('\n') || 'nothing matches'); print(`${REPOS.length} shown of 81 (some are private copies or jobs and stay off this page). filter: repos film|games|emlux|climate|campus|agents`, 'm');
  } },
  stats: { d: 'languages across his code', f() {
    const tot = Object.values(LANGS).reduce((a, b) => a + b, 0);
    print(Object.entries(LANGS).slice(0, 9).map(([k, v]) => `${k.padEnd(12)} ${'█'.repeat(Math.max(1, Math.round(v / tot * 40)))} ${(v / tot * 100).toFixed(1)}%`).join('\n'));
    print('bytes from GitHub language stats, vendored Graphify excluded', 'm');
  } },
  neofetch: { d: 'ship info', f() {
    const art = ['      .-""""-.     ', '     /  .--.  \\    ', '    |  ( 0  0)|    ', '     \\  \'--\'  /    ', "      '-.__.-'     "];
    const info = [`<span class="c">mokdavony</span>@<span class="c">uranus</span>`, 'os: Field Notes 1.0 (no build step)', `host: ${location.host || 'local'}`, 'shell: alien-sh', 'kernel: vanilla JS + one fragment shader', `uplink: Uturu, Abia State (${lagosNow().text} WAT)`, 'deps: 0 · third-party requests: 0'];
    print(art.map((r, i) => esc(r) + (info[i] || '')).concat(info.slice(art.length).map(x => ' '.repeat(19) + x)).join('\n'));
  } },
  specimen: { d: 'what I know about your vessel', f() {
    const n = navigator, c = n.connection || {};
    line([`cores: ${n.hardwareConcurrency ?? 'hidden'}`, `memory: ${n.deviceMemory ? n.deviceMemory + ' GB' : 'hidden'}`, `battery: ${vessel.battery != null ? vessel.battery + '%' + (vessel.charging ? ' charging' : '') : 'hidden'}`, `network: ${c.effectiveType || 'unknown'}${c.saveData ? ' save-data' : ''}`, `screen: ${screen.width}x${screen.height} @${devicePixelRatio}x`, `motion: ${state.reducedMotion ? 'reduced' : 'full'}`, `language: ${n.language}`, `timezone: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`, `render tier: ${state.tier}/3 (${state.tierReason})`, `gpu: ${state.gpu}`, `self-report: ${vessel.report || 'none'}`].join('\n'));
    print('All of this stays in your browser. AiAware does the same thing for AI coding tools.', 'm');
  } },
  battery: { d: 'AiAware battery reading', f() { line(vessel.battery != null ? `${vessel.battery}%${vessel.charging ? ', charging' : ''}${vessel.battery <= 20 ? '. I would rest if I were you.' : ''}` : 'your browser hides the battery from me. wise.'); } },
  lowpower: { d: 'lowpower on|off', f(a) { const v = a[0] !== 'off'; store.set('lpManual', v); setLowPower(v, 'manual'); line(v ? 'low power on: sky off, 30 fps toys' : 'full power'); } },
  lagos: { d: 'time at the landing site', f() { const L = lagosNow(); line(`${L.text} in Uturu (WAT, UTC+1). ${L.h < 6 ? 'David is probably asleep, or rendering.' : L.h < 16 ? 'Probably in class.' : 'Probably building.'}`); } },
  grade: { d: 'grade <sts per 10cm> [base size]  real EMLUX math', f(a) {
    const g = parseFloat(a[0]); const base = (a[1] || 'M').toUpperCase();
    if (!(g > 0) || !SIZES.includes(base)) return line('usage: grade 22 M   (gauge in stitches per 10 cm, base size XS..5XL)', 'e');
    const rows = grade({ gauge: g, base, baseFinished: (CYC_BUST_CM[base] + 10) / 2, factor: 0.5, repeat: 2 });
    print(rows.map(r => `${r.size.padEnd(4)} ${r.finished.toFixed(1).padStart(6)} cm  → ${String(r.sts).padStart(4)} sts`).join('\n'));
    print('front panel width (half of bust + 10 cm ease), stitch repeat 2. finished(target) = finished(base) + (body(target) − body(base)) × 0.5', 'm');
  } },
  hash: { d: 'hash <text>  SHA-256 like a Farm Passport', async f(a) { const t = a.join(' '); if (!t) return line('usage: hash <text>', 'e'); const h = await sha256(t); line(h || 'WebCrypto needs https'); } },
  fortune: { d: 'wisdom from his READMEs', f() { line(FORTUNES[Math.floor(Math.random() * FORTUNES.length)]); } },
  decode: { d: 'decode the transmission', f() { line('“I still wonder what humans look like.”'); secret('decode'); } },
  abduct: { d: 'you know what this does', async f() { close(); (await import('./secrets.js')).abduct(); } },
  human: { d: 'switch to human mode (not recommended)', async f() { close(); (await import('./secrets.js')).humanMode(true); } },
  rush: { d: 'one-screen summary', f() { close(); rush(true); } },
  secrets: { d: 'secrets found', f() { const s = store.get('secrets', []); line(`${s.length}/${Object.keys(SECRETS).length} found${s.length ? ': ' + s.join(', ') : ''}`); } },
  github: { d: 'open a channel', f() { print('<a href="https://github.com/plastic-dude" rel="noopener">https://github.com/plastic-dude</a>  (the only verified frequency)'); } },
  ask: { d: 'ask <question>  ask the alien (answers from his READMEs)', async f(a) {
    if (!a.length) { close(); (await import('./ask.js')).open(); return; }
    line((await (await import('./ask.js')).text(a.join(' '))));
  } },
  match: { d: 'match <job description>  mission match, line by line', async f(a) {
    if (!a.length) { line('paste a job description after `match`, or open the Ask panel (press /) and paste it there.', 'm'); return; }
    line(await (await import('./ask.js')).text(a.join(' ').split(/[,;]|\s-\s/).join('\n'), { job: true }));
  } },
  hire: { d: 'how to reach David', f() { CMDS.github.f(); print('or seal an encrypted message: <a href="#contact">TX-09 · open a channel</a> (encrypted on your device; only David can read it)'); } },
  trailer: { d: 'the site films itself (one minute; any key cuts)', async f() { close(); (await import('./trailer.js')).roll(); } },
  curl: { d: 'curl david.txt  the alien as plain text', async f(a) {
    const t = (a[a.length - 1] || 'david.txt').toLowerCase();
    if (t !== 'david.txt' && !t.endsWith('/david.txt') && t !== '-s') return line(`curl: (6) Could not resolve host: ${t}. Try: curl david.txt`, 'e');
    const { transmission } = await import('./txt.js');
    line(transmission(false)); secret('curl');
    print('From a real shell, in colour: <span class="c">curl -s ' + esc(new URL('david.txt', location.href).href) + '</span>', 'm');
  } },
  uranus: { d: 'where Uranus is today (real ephemeris)', async f() {
    const { uranusNow, fmtLight } = await import('./ephem.js'); const u = uranusNow();
    line([`distance from Earth   ${u.dist.toFixed(3)} AU`, `light-time            ${fmtLight(u.light)} (${Math.round(u.light)} s)`, `distance from the Sun ${u.r.toFixed(3)} AU`, `sub-solar latitude    ${u.subSolar.toFixed(2)}° (${u.season}ern summer side lit)`, `sub-Earth latitude    ${u.subEarth.toFixed(2)}°`, `phase angle           ${u.phase.toFixed(2)}°`, `ecliptic longitude    ${u.lon.toFixed(2)}°`].join('\n'));
    print('J2000 orbital elements + IAU pole (RA 257.311°, Dec −15.175°). The sky shader lights the planet from this.', 'm');
  } },
  music: { d: 'music [on|off]  now playing (or np); off mutes', async f(a) {
    const m = await import('./music.js');
    if (a[0] === 'on' || a[0] === 'off') { m.setMuted(a[0] === 'off'); line(a[0] === 'off' ? 'soundtrack muted. `music on` brings it back.' : 'soundtrack on.'); return; }
    const t = m.nowPlaying(), mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    line(`♪ ${t.muted ? 'MUTED' : t.playing ? 'RECEIVING' : t.failed ? 'NO SIGNAL (generated score instead)' : 'STANDING BY (starts on your next scroll, tap or key)'}`);
    line(`  ${t.title} — ${t.artist}${t.tag ? ' ' + t.tag : ''}${t.producer ? `, prod. ${t.producer}` : ''}`);
    line(`  track ${t.index + 1} of ${t.count}${t.duration ? `  ${mmss(t.time)} / ${mmss(t.duration)}` : ''}  ·  \`skip\` for the next, \`music off\` to mute`, 'm');
  } },
  np: { hidden: true, f(a) { return CMDS.music.f(a); } },
  sound: { hidden: true, f(a) { return CMDS.music.f(a.length ? a : ['on']); } },
  skip: { d: 'next track on the soundtrack', async f() { const m = await import('./music.js'); const t0 = m.nowPlaying(); if (!m.skip()) { line(t0.muted ? 'the soundtrack is muted. `music on` first.' : 'nothing is playing yet.', 'e'); return; } const t = m.nowPlaying(); line(t.count > 1 ? `♪ next: ${t.title} — ${t.artist}` : `♪ one track on the reel: ${t.title} — ${t.artist}, from the top`); } },
  history: { d: 'command history', f() { line(history.slice(-20).map((h, i) => `${String(i + 1).padStart(3)}  ${h}`).join('\n') || '(empty)'); } },
  clear: { d: 'clear screen', f() { out.innerHTML = ''; } },
  exit: { d: 'close terminal', f() { close(); } },
  '999': { hidden: true, async f() {
    const { MEMORIAL: M } = await import('./memorial.js');
    print(esc(M.k), 'c'); line(M.name); line(M.dates); line('\u00a0'); line(M.text); line('\u00a0'); line(M.sign);
    secret('juice');
  } },
  juice: { hidden: true, f() { return CMDS['999'].f(); } },
  sudo: { hidden: true, f() { secret('sudo'); line('sudo: permission denied. You are human. Humans do not get root on Uranus.', 'e'); } },
  'rm': { hidden: true, f(a) { if (a.join(' ').includes('-rf')) { line('deleting planet...', 'e'); window.__void?.glitch(1); root.style.filter = 'hue-rotate(90deg) contrast(1.4)'; setTimeout(() => { root.style.filter = ''; line('just kidding. Nothing is ever deleted. (Goliath rule.)'); }, 1400); } else line('rm: refusing. nothing is ever deleted.', 'e'); } },
  ufo: { hidden: true, f() { CMDS.abduct.f(); } },
  god: { hidden: true, f() { line('GOD-LEVEL standard: 100% precision. verified claims. zero hallucinations. build + lint must pass.'); } },
  mothership: { hidden: true, f() { close(); location.hash = '#mothership'; } },
  play: { hidden: true, f() { close(); location.hash = '#ex-flow'; } },
  action: { hidden: true, async f() { close(); (await import('./spells.js')).cast('action'); } },
};

function run(raw) {
  const s = raw.trim(); if (!s) return;
  history.push(s); history = history.slice(-50); store.set('termHistory', history); hi = history.length;
  print(`<span class="c">specimen@earth:~$</span> ${esc(s)}`);
  const [cmd, ...args] = s.split(/\s+/);
  const c = CMDS[cmd.toLowerCase()];
  if (!c) { line(`${cmd}: command not found. type \`help\`.`, 'e'); return; }
  try { const r = c.f(args); if (r?.catch) r.catch(e => line(String(e), 'e')); } catch (e) { line(String(e), 'e'); }
}

form.addEventListener('submit', e => { e.preventDefault(); const v = input.value; input.value = ''; run(v); });
input.addEventListener('keydown', e => {
  if (e.key === 'ArrowUp') { e.preventDefault(); hi = Math.max(0, hi - 1); input.value = history[hi] || ''; }
  else if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(history.length, hi + 1); input.value = history[hi] || ''; }
  else if (e.key === 'Tab') {
    e.preventDefault();
    const parts = input.value.split(' ');
    const pool = parts.length > 1 && ['open', 'cat'].includes(parts[0]) ? Object.keys(EXHIBITS) : Object.keys(CMDS).filter(k => !CMDS[k].hidden);
    const m = pool.filter(k => k.startsWith(parts[parts.length - 1]));
    if (m.length === 1) { parts[parts.length - 1] = m[0]; input.value = parts.join(' ') + ' '; } else if (m.length) line(m.join('  '), 'm');
  } else if (e.key === 'Escape') close();
  else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; }
});
$('#term-close').addEventListener('click', () => close());
box.addEventListener('click', e => { if (e.target === box) close(); });
box.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

export function open(cmd) {
  lastFocus = document.activeElement;
  box.hidden = false; secret('terminal');
  if (!booted) {
    booted = true;
    print('<span class="c">uplink established.</span> MOKDAVONY field terminal. type <span class="c">help</span>.', '');
    print(`specimen #${String(vessel.specimen).padStart(4, '0')} connected from ${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)}.`, 'm');
  }
  setTimeout(() => input.focus(), 30);
  if (cmd) run(cmd);
}
export function close() {
  box.hidden = true;
  if (lastFocus?.focus) lastFocus.focus();
}
