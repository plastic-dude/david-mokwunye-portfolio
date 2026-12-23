// TX-09, a real channel. The visitor's message is sealed in this browser to David's public key
// (uturu-crypto.js: ECDH P-256 → HKDF → AES-GCM) and leaves only as an armoured block, through the
// visitor's own mail app or WhatsApp. Nothing is sent by the page. The arrival time on Uranus is the
// real light-time across today's Earth–Uranus distance (ephem.js).
import { el, emit, toast } from '../core.js';
import { uranusNow, fmtLight } from '../ephem.js';

// David's inbox for the mailto link. Left empty on purpose until he chooses one: with no address the
// mail app opens with the block filled in and the recipient blank.
export const CONTACT_EMAIL = '';
const MAX = 700; // keeps the armoured block inside what mail and WhatsApp links carry everywhere

export default function channel(node) {
  const lightP = document.getElementById('lightline');
  const arrive = () => {
    const u = uranusNow(), at = new Date(Date.now() + u.light * 1000);
    const hm = at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return { u, hm, text: `Your transmission reaches Uranus at ${hm} (your local time): light needs ${fmtLight(u.light)} to cross today's ${u.dist.toFixed(2)} AU.` };
  };
  const paint = () => { if (lightP) lightP.textContent = arrive().text; };
  paint(); setInterval(() => { if (!document.hidden) paint(); }, 30000);

  if (!window.crypto?.subtle) {
    node.append(el('p', { class: 'ch-status', text: 'This browser hides WebCrypto on insecure pages, so a sealed transmission cannot be made here. GitHub still reaches me.' }));
    return;
  }
  const ta = el('textarea', { id: 'chan-msg', rows: '4', maxlength: String(MAX), spellcheck: 'true', placeholder: 'Write to the alien. Sign it however you like humans to find you.' });
  const count = el('span', { class: 'chan-count', text: `0/${MAX}` });
  const go = el('button', { class: 'tbtn hot', type: 'button', text: 'Seal transmission' });
  const pre = el('pre', { class: 'chan-block', tabindex: '0', hidden: true, 'aria-label': 'Your sealed transmission' });
  const mail = el('a', { class: 'tbtn', rel: 'noopener', hidden: true, text: 'Send by email' });
  const wa = el('a', { class: 'tbtn', rel: 'noopener', target: '_blank', hidden: true, text: 'Send on WhatsApp' });
  const copy = el('button', { class: 'tbtn', type: 'button', hidden: true, text: 'Copy block' });
  const status = el('p', { class: 'ch-status', role: 'status', 'aria-live': 'polite' });
  node.append(
    el('label', { class: 'chan-l', for: 'chan-msg' }, el('span', { text: 'Encrypted channel' }), count), ta,
    el('div', { class: 'bench-ui' }, go, mail, wa, copy), pre, status);

  ta.addEventListener('input', () => { count.textContent = `${ta.value.length}/${MAX}`; if (!pre.hidden) { pre.hidden = mail.hidden = wa.hidden = copy.hidden = true; } });
  let block = '';
  go.addEventListener('click', async () => {
    const msg = ta.value.trim();
    if (!msg) { status.textContent = 'Nothing to seal yet. Even one word travels.'; ta.focus(); return; }
    go.disabled = true;
    try {
      const { seal } = await import('../uturu-crypto.js');
      const a = arrive();
      block = await seal(msg);
      pre.textContent = block; pre.hidden = false;
      const intro = `Transmission for MOKDAVONY. Sealed on Earth, readable only on Uranus (arrives about ${a.hm} sender's time).\n\n`;
      mail.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('UTURU TRANSMISSION')}&body=${encodeURIComponent(intro + block)}`;
      wa.href = `https://wa.me/?text=${encodeURIComponent(intro + block)}`;
      mail.hidden = wa.hidden = copy.hidden = false;
      status.textContent = `Sealed: ${msg.length} characters became ${block.length} of ciphertext armour. Only David's private key opens it; this page cannot read it back. ${CONTACT_EMAIL ? '' : 'Email opens with the block ready; add the recipient you know him by. '}${a.text}`;
      emit('sfx', { k: 'seal' });
    } catch (err) {
      status.textContent = `The seal failed in this browser (${err.name || err}). GitHub still reaches me.`;
    } finally { go.disabled = false; }
  });
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(block); toast('Transmission copied. Paste it anywhere David reads.'); }
    catch { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Selected. Copy it with your keyboard.'); }
  });
  status.textContent = 'Type a message and seal it. Encryption happens on this device: ECDH P-256, then AES-GCM.';
}
