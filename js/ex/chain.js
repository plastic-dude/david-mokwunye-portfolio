// Dealer-seal, as a working miniature: an append-only audit trail where each event is sealed with
// SHA-256(previous seal | event | detail). Edit any line and every seal after it stops matching:
// the chain snaps at the first forgery, exactly as Dealer-seal's /verify reports it.
// Real WebCrypto hashing; the agreement and parties are synthetic.
import { el, sha256, state, vibrate, emit } from '../core.js';

const EVENTS = [
  ['created', 'Draft seal created · pilot agreement'],
  ['sent', 'Signing links sent to Party A and Party B'],
  ['viewed', 'Party B opened the terms'],
  ['consented', 'Party B ticked e-sign consent'],
  ['signed', 'Party A and Party B typed their names'],
  ['sealed', 'Terms locked, write-once'],
];

export default async function chain(node) {
  const gsap = window.gsap; const anim = gsap && state.tier > 0;
  const status = el('p', { class: 'ch-status', role: 'status', 'aria-live': 'polite' });
  const list = el('ol', { class: 'ch-list' });
  const reseal = el('button', { class: 'tbtn', type: 'button', text: 'Restore the original' });
  const verify = el('button', { class: 'tbtn hot', type: 'button', text: 'Run /verify' });
  node.append(el('div', { class: 'bench-ui' }, verify, reseal, el('span', { text: 'Edit any line, then verify.' })), list, status);
  if (!crypto?.subtle) { status.textContent = 'This browser hides WebCrypto on insecure pages, so the seals cannot be computed here.'; return; }

  const rows = EVENTS.map(([ev, text], i) => {
    const inp = el('input', { type: 'text', value: text, 'aria-label': `Audit event ${i + 1}, ${ev}`, spellcheck: 'false', autocomplete: 'off' });
    const hash = el('code', { class: 'ch-hash' });
    const li = el('li', { class: 'ch-blk' },
      el('span', { class: 'chn-no', text: String(i + 1).padStart(2, '0') }),
      el('div', { class: 'ch-body' }, el('b', { class: 'ch-ev', text: ev }), inp, hash),
      el('i', { class: 'ch-link', 'aria-hidden': 'true' }));
    list.append(li);
    return { ev, text, inp, hash, li };
  });
  const seal = async (texts) => { const out = []; let prev = 'genesis'; for (let i = 0; i < rows.length; i++) { prev = await sha256(`${prev}|${rows[i].ev}|${texts[i]}`); out.push(prev); } return out; };
  let sealed = await seal(rows.map(r => r.text));
  const short = h => h.slice(0, 12) + '…' + h.slice(-4);
  rows.forEach((r, i) => { r.hash.textContent = short(sealed[i]); });

  let running = null;
  async function run() {
    running?.kill?.();
    const now = await seal(rows.map(r => r.inp.value));
    const bad = now.findIndex((h, i) => h !== sealed[i]);
    rows.forEach((r, i) => { r.li.classList.remove('ok', 'bad', 'forged'); r.hash.textContent = short(now[i]); });
    const paint = i => { const r = rows[i]; const broken = bad >= 0 && i >= bad; r.li.classList.add(broken ? 'bad' : 'ok'); if (i === bad) r.li.classList.add('forged'); };
    const done = () => {
      if (bad < 0) { status.textContent = `Chain intact: ${rows.length} of ${rows.length} seals recompute to the stored values.`; emit('sfx', { k: 'ok' }); }
      else { emit('sfx', { k: 'crack' }); status.textContent = `Chain BROKEN at #${bad + 1} (${rows[bad].ev}). The forged line changes its seal, and every seal after it.`; vibrate([30, 40, 60]); }
    };
    if (!anim) { rows.forEach((_, i) => paint(i)); done(); return; }
    // the verifier walks the chain: each block lights as its seal is recomputed, and the link
    // under a forged block snaps
    const tl = running = gsap.timeline({ onComplete: done });
    rows.forEach((r, i) => {
      tl.call(() => { paint(i); emit('sfx', { k: 'tick', i, bad: bad >= 0 && i >= bad }); }, null, i * .16)
        .fromTo(r.li, { x: 0 }, bad >= 0 && i === bad ? { keyframes: [{ x: -6, duration: .05 }, { x: 5, duration: .05 }, { x: -3, duration: .05 }, { x: 0, duration: .05 }], ease: 'none', clearProps: 'transform' } : { x: 0, duration: .01 }, i * .16);
    });
  }
  verify.addEventListener('click', run);
  reseal.addEventListener('click', () => { rows.forEach(r => { r.inp.value = r.text; }); run(); });
  let t = 0;
  rows.forEach(r => r.inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 450); }));
  status.textContent = 'Six sealed events. Each seal is SHA-256 of the previous seal plus the event.';
}
