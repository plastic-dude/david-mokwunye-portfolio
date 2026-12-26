// Boot order: tier (decides everything) → awareness → void (WebGL) → motion → intro → lazy artefacts → secrets.
import { $, $$, state, store, setLowPower, root, secret, updateSecretCount, toast, SECRETS, emit, on, onScroll, idle } from './core.js';
import { decideTier, startGovernor } from './tier.js';
import { initAware } from './aware.js';
import { initVoid } from './void.js';
import { initMotion } from './motion.js';
import { initSecrets } from './secrets.js';
import { uranusNow } from './ephem.js';

window.__booted = true;
if (state.reducedMotion) root.classList.add('reduced');
decideTier();
updateSecretCount();
$$('.secret-total').forEach(n => { n.textContent = Object.keys(SECRETS).length; });

const lpManual = store.get('lpManual', null);
if (lpManual === true) setLowPower(true, 'manual');
initAware();

// a press on the commentary toggle before the extras arrive is kept, and fetches them at once
let extrasP = null, loadExtras = () => {};
$('#dc-toggle')?.addEventListener('click', e => {
  if (window.__dcReady) return;
  const next = !store.get('dc', false); store.set('dc', next); e.currentTarget.setAttribute('aria-pressed', String(next));
  if (next) toast('Director\'s commentary is on its way.');
  loadExtras();
});

const gsapReady = () => new Promise(res => { if (window.gsap) return res(); addEventListener('DOMContentLoaded', () => res(), { once: true }); });

(async () => {
  await gsapReady();
  const V = initVoid();
  window.__void = V;
  const M = initMotion(V);
  M.intro();
  startGovernor();
  wake();
  initSecrets({ openTerminal, sky: { glitch: v => V.glitch(v) } });
  emit('booted');
  // the living favicon (reading progress, the alien's eyes, secrets): on a quiet moment, every tier but 0
  if (state.tier > 0) idle().then(() => import('./favicon.js')).then(m => m.default()).catch(err => console.error('favicon failed', err));
  // v4: Ask the alien is wired at once (its knowledge loads only when someone starts asking); the director
  // and the discoveries follow on an idle moment, on every tier
  import('./ask.js').then(m => { m.init(); window.__ask = m; return idle().then(() => Promise.all([import('./director.js'), import('./discover.js')])).then(([d, x]) => { window.__director = d.default({ ask: m }); x.init(); }); }).catch(err => console.error('ask failed', err));
  // the next wave (bean, tilt, commentary, credits, field log) is not needed to read the page: it
  // arrives on a quiet moment after the opening, as its own module
  // On lean phones it also waits for the reader to pause scrolling, so it never lands on a fling.
  loadExtras = () => extrasP || (extrasP = import('./extras.js').then(m => m.default({ V, openTerminal })).catch(err => console.error('extras failed', err)));
  // v3's surprise layer: only on tiers 2 and 3 without reduced motion, after the extras, on an idle moment
  const ric = fn => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 200));
  const loadWonder = () => { if (state.tier >= 2 && !state.reducedMotion) new Promise(ric).then(() => import('./wonder.js')).then(m => m.default({ V })).catch(err => console.error('wonder failed', err)); };
  setTimeout(() => (state.tier > 1 ? Promise.resolve() : quietScroll(1200)).then(idle).then(() => { loadExtras(); setTimeout(loadWonder, 1500); }), state.tier <= 1 ? 3500 : 1800);
})();

$('#lp-toggle')?.addEventListener('click', () => {
  const next = !state.lowPower; store.set('lpManual', next); setLowPower(next, 'manual');
  toast(next ? 'Low-power mode: the void is off, toys run at 30 fps.' : 'Full power. Stars back on.');
  if (!next && !window.__void?.ok) location.reload();
});

// Artefacts wake as they approach: fonts first (class), then their module.
const modules = { autowood: 'autowood', oldbrain: 'oldbrain', shotcraft: 'shotcraft', flow: 'flow', stitch: 'stitch', terrafide: 'terrafide', goliath: 'goliath', campus: 'campus', ocha: 'ocha', festive: 'festive', archive: 'archive', monkeypost: 'monkeypost', meridian: 'meridian', moneywey: 'moneywey' };
const toys = { hive: 'hive', galaxy: 'galaxy', draw: 'draw', chain: 'chain', chunks: 'chunks', mission: 'mission', observe: 'observe', qa: 'qa', beanset: 'beanset', duel: 'duel', swatch: 'swatch', brain: 'brain', skyrush: 'skyrush', channel: 'channel' };
const loaded = new WeakSet();
const LATE = new Set(['chain', 'chunks', 'mission', 'observe', 'qa', 'beanset', 'duel', 'swatch', 'brain', 'skyrush', 'channel', 'monkeypost', 'meridian', 'moneywey']);
const quietScroll = ms => new Promise(res => { const chk = () => (performance.now() - lastScroll > ms ? res() : setTimeout(chk, 250)); chk(); });
async function load(node, file) {
  if (loaded.has(node)) return; loaded.add(node);
  try {
    // the wave's toys wire on a reading pause on lean phones, never in the middle of a fling
    if (state.tier <= 1 && LATE.has(file)) await quietScroll(700);
    const mod = await import(`./ex/${file}.js`);
    node.querySelectorAll(':scope > .bench-nojs').forEach(n => n.remove());
    // wire each artefact on a quiet moment, one per idle period, so setup never lands on a scroll frame
    await idle();
    const t0 = performance.now();
    await mod.default(node, { gsap: window.gsap, ST: window.ScrollTrigger, V: window.__void, tier: state.tier, idle });
    performance.measure?.('artefact:' + file, { start: t0, end: performance.now() });
    node.dataset.ready = '1';
    softRefresh();
  } catch (err) {
    console.error('artefact failed:', file, err);
    node.append(Object.assign(document.createElement('p'), { className: 'toy-err', textContent: 'This artefact failed to wake up. The field note beside it still tells the story.' }));
  }
}
// Refresh ScrollTrigger only when the reader is not mid-scroll (a refresh briefly resets scroll
// positions and is expensive on lean phones), and coalesce bursts of module loads into one.
let lastScroll = 0, refreshT = 0;
onScroll(() => { lastScroll = performance.now(); });
function softRefresh() {
  clearTimeout(refreshT);
  refreshT = setTimeout(function go() {
    if (performance.now() - lastScroll < 400) { refreshT = setTimeout(go, 300); return; }
    window.ScrollTrigger?.refresh();
  }, 700); // long enough that an artefact and the bench beside it, waking together, share one refresh
}
// Lean: off-screen artefacts skip layout and paint entirely (content-visibility). Each one keeps
// its measured height as a placeholder, so the scrollbar does not jump. Reads first, then writes.
function containArtefacts() {
  if (state.tier !== 1 || !CSS.supports?.('content-visibility', 'auto')) return;
  idle().then(() => {
    const els = $$('.ex, .bench, .hive-stage, .galaxy-stage, .draw-stage, .also');
    const hs = els.map(e => e.offsetHeight);
    els.forEach((e, i) => { if (hs[i] > 200) { e.style.containIntrinsicSize = `auto ${hs[i]}px`; e.classList.add('cv'); } });
  });
}
// Each artefact's skin uses its own typefaces. Fetch them well before it wakes, so the switch from the
// body face happens once, with the files already decoded, instead of a fallback layout and a swap.
let fontMap = null;
function artefactFonts(ex) {
  if (!fontMap) {
    fontMap = new Map();
    for (const sh of document.styleSheets) {
      let rules; try { rules = sh.cssRules; } catch { continue; }
      for (const r of rules) {
        const ff = r.style?.fontFamily; if (!ff || !r.selectorText || ff.includes('var(')) continue;
        let hits; try { hits = document.querySelectorAll(r.selectorText.replace(/:not\(\.awake\)/g, '')); } catch { continue; }
        const fams = ff.split(',').map(f => f.trim().replace(/^['"]|['"]$/g, ''));
        hits.forEach(h => { const host = h.closest('.ex'); if (!host) return; const set = fontMap.get(host) || new Set(); fams.forEach(f => set.add(f)); fontMap.set(host, set); });
      }
    }
  }
  const want = fontMap.get(ex); if (!want || !document.fonts) return Promise.resolve();
  const jobs = []; document.fonts.forEach(f => { if (f.status === 'unloaded' && want.has(f.family.replace(/['"]/g, ''))) jobs.push(f.load().catch(() => {})); });
  return Promise.all(jobs);
}
function wake() {
  containArtefacts();
  const fontsReady = new WeakMap();
  const pre = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; pre.unobserve(e.target);
    fontsReady.set(e.target, idle().then(() => artefactFonts(e.target)));
  }), { rootMargin: state.tier <= 1 ? '1600px 0px' : '2000px 0px' });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    const n = e.target;
    if (n.classList.contains('ex')) {
      // swap the skin in on a quiet moment, and settle its layout there rather than on a scroll frame
      Promise.race([fontsReady.get(n) || Promise.resolve(), new Promise(r => setTimeout(r, 1500))]).then(idle).then(() => {
        n.classList.add('awake'); void n.offsetHeight;
        const f = modules[n.dataset.ex]; if (f) load(n, f);
      });
    }
    else if (n.dataset.mod && toys[n.dataset.mod]) load(n, toys[n.dataset.mod]);
  }), { rootMargin: state.tier <= 1 ? '600px 0px' : '900px 0px' });
  $$('.ex').forEach(n => io.observe(n));
  // artefact typefaces start loading once the page's own headings are split (SplitText wants settled fonts)
  let preOn = false; const startPre = () => { if (preOn) return; preOn = true; $$('.ex').forEach(n => pre.observe(n)); };
  on('split', startPre); setTimeout(startPre, 4000);
  // every stand-alone toy outside an artefact wakes the same way (artefact parts are wired by their artefact)
  $$('[data-mod]').forEach(n => { if (toys[n.dataset.mod] && !n.closest('.ex')) io.observe(n); });
  // lazy videos: the file is attached as it nears the screen, and it plays only while at least
  // half of it is visible (never on Save-Data / tier 0)
  const near = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; near.unobserve(e.target);
    const v = e.target; if (!v.src && v.dataset.src) { v.preload = 'metadata'; v.src = v.dataset.src; }
  }), { rootMargin: '300px 0px' });
  const vio = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting && e.intersectionRatio >= .5) {
      if (!v.src && v.dataset.src) v.src = v.dataset.src;
      if (state.tier > 0 && !state.lowPower) v.play?.().catch(() => {});
    } else if (!v.paused) v.pause?.();
  }), { threshold: [0, .5] });
  $$('video.lazy-video').forEach(v => {
    if (state.tier === 0) { v.controls = true; v.preload = 'none'; v.src = v.dataset.src; }
    else { near.observe(v); vio.observe(v); }
  });
}

function openFromHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h) return;
  if (h === 'terminal') { openTerminal(); return; }
  if (h === 'tldr') { import('./aware.js').then(m => m.rush(true)); return; }
  if (h === 'trailer') { import('./trailer.js').then(m => m.roll()); return; }
  if (h.startsWith('duel=')) {
    // a fight link: bring the arena bench up now; the bench reads the fight from the hash itself
    const b = document.getElementById('bench-duel'), st = b?.querySelector('[data-mod="duel"]');
    b?.scrollIntoView({ block: 'start' }); if (st) load(st, 'duel'); return;
  }
  if (h === 'mothership') { root.classList.toggle('blueprint'); toast('Blueprint mode. Visit #mothership again to leave.'); return; }
  const t = document.getElementById(h);
  if (t?.classList.contains('ex')) { t.classList.add('awake'); const f = modules[t.dataset.ex]; if (f) load(t, f); }
}
addEventListener('hashchange', openFromHash);
openFromHash();

let term = null;
export async function openTerminal(cmd) {
  if (!term) term = await import('./terminal.js');
  term.open(cmd);
}
window.__openTerminal = openTerminal;
$('#term-open')?.addEventListener('click', () => openTerminal());
$('#print-btn')?.addEventListener('click', () => print());
// the soundtrack (js/music.js + js/playlist.js): on by default, starts on the first gesture the browser
// accepts, ♪ mutes. Loaded with the page so its gesture listeners are armed from the start.
import('./music.js').catch(err => console.error('music failed', err));

// Uranus lives in the canvas: hit-test clicks on empty sky against its drawn position.
let pokes = 0;
document.addEventListener('click', e => {
  if (e.target.closest('a,button,input,select,textarea,label,.ex,.scan-card,.mini,.term,.tldr-card,.also,.laws,.hive-stage,.galaxy-stage,.draw-stage,.bench,.mission,.obs,.roll,.ends')) return;
  const V = window.__void; if (!V?.ok) return;
  const W = innerWidth, H = innerHeight, asp = W / H;
  const sc = Math.min(2, scrollY / Math.max(1, H));
  const cx = asp > 1.1 ? asp * .5 - .42 : .14, cy = (asp > 1.1 ? .16 : .24) + sc * .42, rad = asp > 1.1 ? .25 : .21;
  const px = W / 2 + cx * H, py = H / 2 - cy * H;
  if (Math.hypot(e.clientX - px, e.clientY - py) < rad * H * 1.15) {
    pokes++; V.glitch(.5);
    const ur = uranusNow();
    const lines = ['That is Uranus. It rolls on its side.', 'Axial tilt: about 98 degrees.', `Today the Sun stands over latitude ${ur.subSolar.toFixed(1)}° ${ur.season}: that is the pole you see lit.`, 'It is −224 °C up here. Bring a sweater (Stitch & Scale can grade one).', 'Still poking.', 'Five pokes.', 'No Uranus jokes. I live here.'];
    toast(lines[Math.min(pokes - 1, lines.length - 1)]);
    if (pokes === 7) secret('uranus');
  }
});

console.log('%c👽 ALIEN', 'font:700 22px monospace;color:#c6ff3d;background:#04050a;padding:6px 10px');
console.log('%cHuman detected in the console. You are clearly the curious kind.\nTry: alien.help()', 'font:12px monospace;color:#9fe3dc');
