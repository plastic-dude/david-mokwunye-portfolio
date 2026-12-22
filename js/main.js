// Boot. Order: awareness (cheap, sets power state) -> sky -> lazy toys -> secrets.
import { $, $$, state, store, setLowPower, root, secret, updateSecretCount, toast, SECRETS, emit } from './core.js';
import { initAware } from './aware.js';
import { initSky } from './sky.js';
import { initSecrets } from './secrets.js';

if (state.reducedMotion) root.classList.add('reduced');
updateSecretCount();
$$('.secret-total, #secret-total').forEach(n => { n.textContent = Object.keys(SECRETS).length; });

initAware();
const sky = initSky();
window.__sky = sky;

// low-power toggle (manual choice is remembered and wins over the battery rule)
const lpManual = store.get('lpManual', null);
if (lpManual === true) setLowPower(true, 'manual');
$('#lp-toggle')?.addEventListener('click', () => {
  const next = !state.lowPower; store.set('lpManual', next); setLowPower(next, 'manual');
  toast(next ? 'Low-power mode: sky off, toys at 30 fps.' : 'Full power. Stars back on.');
});

// Glyph decode on headings: alien glyphs resolve into English as they enter the screen.
const GLYPHS = 'ΔΛΞΠΣΦΨΩЖЯΘБДЛЮϞ#%&@';
function decode(elm) {
  if (elm.dataset.done) return; elm.dataset.done = '1';
  if (state.reducedMotion) return;
  const text = elm.textContent; const n = text.length; let f = 0; const total = 26;
  elm.setAttribute('aria-label', text);
  const step = () => {
    f++;
    const k = Math.floor((f / total) * n);
    let out = '';
    for (let i = 0; i < n; i++) out += i < k || text[i] === ' ' ? text[i] : GLYPHS[(i * 7 + f) % GLYPHS.length];
    elm.textContent = out;
    if (f < total) setTimeout(step, 30); else { elm.textContent = text; elm.removeAttribute('aria-label'); }
  };
  step();
}
const gio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { decode(e.target); gio.unobserve(e.target); } }), { threshold: 0.6 });
$$('[data-glyph]').forEach(h => gio.observe(h));

// Lazy toys: each exhibit's module loads only when it approaches the screen.
const loaded = new WeakSet();
async function loadToy(node) {
  if (loaded.has(node)) return; loaded.add(node);
  const name = node.dataset.toy;
  try {
    const mod = await import(`./toys/${name}.js`);
    await mod.default(node);
    node.dataset.ready = '1';
  } catch (err) {
    console.error('toy failed:', name, err);
    node.append(Object.assign(document.createElement('p'), { className: 'toy-err', textContent: 'This exhibit failed to wake up. The plaque beside it still tells the story.' }));
  }
}
const tio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { tio.unobserve(e.target); loadToy(e.target); } }), { rootMargin: '400px 0px' });
$$('.toy[data-toy]').forEach(t => tio.observe(t));

// Section highlight in nav
const links = new Map($$('.nav a').map(a => [a.getAttribute('href').slice(1), a]));
const sio = new IntersectionObserver(es => es.forEach(e => {
  const a = links.get(e.target.id); if (!a) return;
  if (e.isIntersecting) { links.forEach(x => x.classList.remove('on')); a.classList.add('on'); }
}), { rootMargin: '-45% 0px -50% 0px' });
links.forEach((_, id) => { const s = document.getElementById(id); if (s) sio.observe(s); });

// Hash navigation is relative to the current document, so it works on any sub-path.
function openFromHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h) return;
  if (h === 'terminal') { openTerminal(); return; }
  if (h === 'tldr') { import('./aware.js').then(m => m.rush(true)); return; }
  if (h === 'mothership') { root.classList.toggle('blueprint'); toast('Blueprint mode. Visit #mothership again to leave.'); return; }
  const t = document.getElementById(h);
  const toy = t?.querySelector?.('.toy[data-toy]'); if (toy) loadToy(toy);
}
addEventListener('hashchange', openFromHash);

// Terminal (lazy)
let term = null;
export async function openTerminal(cmd) {
  if (!term) term = await import('./terminal.js');
  term.open(cmd);
}
window.__openTerminal = openTerminal;
$('#term-open')?.addEventListener('click', () => openTerminal());

$('#print-btn')?.addEventListener('click', () => print());

initSecrets({ openTerminal, sky });

// Uranus is clickable (it lives in the canvas, so hit-test the empty sky)
let pokes = 0;
document.addEventListener('click', e => {
  if (e.target.closest('a,button,input,select,textarea,label,.toy,.plaque,.specimen,.mini,.term,.tldr-card,.themes,.also-grid,.laws')) return;
  const W = innerWidth, H = innerHeight, asp = W / H;
  const sc = Math.min(1.5, scrollY / Math.max(1, H));
  const cx = asp > 1.1 ? asp * .5 - .36 : .12, cy = (asp > 1.1 ? .12 : .30) + sc * .35, rad = asp > 1.1 ? .24 : .2;
  const px = W / 2 + cx * H, py = H / 2 - cy * H;
  if (Math.hypot(e.clientX - px, e.clientY - py) < rad * H * 1.1) {
    pokes++;
    const lines = ['That is Uranus. It rolls on its side.', 'Axial tilt: about 98 degrees.', 'It is −224 °C up here. Bring a sweater (Stitch & Scale can grade one).', 'Still poking.', 'Five pokes.', 'Six.', 'No Uranus jokes. I live here.'];
    toast(lines[Math.min(pokes - 1, lines.length - 1)]);
    if (pokes === 7) secret('uranus');
  }
});

openFromHash();
emit('booted');
console.log('%c👽 MOKDAVONY', 'font:700 22px monospace;color:#c6ff3d;background:#05060a;padding:6px 10px');
console.log('%cHuman detected in the console. You are clearly the curious kind.\nTry: mokdavony.help()', 'font:12px monospace;color:#9fe3dc');
