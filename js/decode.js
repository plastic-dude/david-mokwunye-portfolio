// decode.html: David reads a transmission with his private key, on his own device. No network, no storage.
import { open } from './uturu-crypto.js';

const $ = s => document.querySelector(s);
const out = $('#out');
$('#keyfile').addEventListener('change', async e => { const f = e.target.files?.[0]; if (f) $('#key').value = await f.text(); });
$('#go').addEventListener('click', async () => {
  out.className = ''; out.textContent = 'Decoding…';
  let jwk;
  try { jwk = JSON.parse($('#key').value); } catch { out.className = 'bad'; out.textContent = 'The key is not valid JSON (expected a JWK).'; return; }
  if (!jwk.d) { out.className = 'bad'; out.textContent = 'That is a public key. The private key has a "d" field.'; return; }
  try { out.textContent = await open($('#msg').value, jwk); }
  catch (err) { out.className = 'bad'; out.textContent = `Could not open it: ${err.message && !/operation/i.test(err.message) ? err.message : 'it was altered, cut short, or sealed to another key.'}`; }
});
