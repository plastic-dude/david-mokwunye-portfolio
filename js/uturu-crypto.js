// The encrypted channel. A transmission is sealed in the visitor's browser to David's public key and
// can be read only with his private key, which never leaves his device (decode.html reads it there).
//   ECDH P-256 with a fresh key per message → HKDF-SHA-256 (salt: that key, info: below) → AES-256-GCM
//   bytes = 0x01 | ephemeral public key (65, raw) | IV (12) | ciphertext + tag
//   armour = base64 of those bytes, 64 to a line, between BEGIN/END UTURU TRANSMISSION
// WebCrypto only. Shared by the contact chapter (js/ex/channel.js) and decode.html.
export const DAVID_PUBLIC_KEY = { kty: 'EC', crv: 'P-256', x: 'pxIUUOupy8Qp8zK-xvM80r6Yqx1rUz5LSsHwvZzV0gg', y: 'u3HLGnbLkjMkUgI9vpQ985tmSDvAJ1GsVsBcnAo3Jm0', kid: 'uturu-44704464e512cb16' };
const INFO = new TextEncoder().encode('uturu-transmission-v1');
const BEGIN = '-----BEGIN UTURU TRANSMISSION-----', END = '-----END UTURU TRANSMISSION-----';
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };

const b64 = u8 => btoa(String.fromCharCode(...u8));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function aesKey(priv, pubKey, salt) {
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: pubKey }, priv, 256);
  const ikm = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: INFO }, ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Seal text to a public JWK. Returns the armoured block. */
export async function seal(text, pubJwk = DAVID_PUBLIC_KEY) {
  const { kty, crv, x, y } = pubJwk;
  const pub = await crypto.subtle.importKey('jwk', { kty, crv, x, y }, ECDH, false, []);
  const eph = await crypto.subtle.generateKey(ECDH, true, ['deriveBits']);
  const epk = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const key = await aesKey(eph.privateKey, pub, epk);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)));
  const all = new Uint8Array(1 + 65 + 12 + ct.length);
  all[0] = 1; all.set(epk, 1); all.set(iv, 66); all.set(ct, 78);
  const body = b64(all).match(/.{1,64}/g).join('\n');
  return `${BEGIN}\nkey: ${pubJwk.kid || 'uturu'}\n\n${body}\n${END}`;
}

/** Open an armoured block with a private JWK. Throws if it was not sealed to that key or was altered. */
export async function open(armoured, privJwk) {
  const m = String(armoured).replace(/\r/g, '').match(/-----BEGIN UTURU TRANSMISSION-----([\s\S]*?)-----END UTURU TRANSMISSION-----/);
  if (!m) throw new Error('No UTURU TRANSMISSION block found.');
  const body = m[1].split('\n').filter(l => l && !/^[\w-]+:/.test(l.trim())).join('').replace(/\s+/g, '');
  const all = unb64(body);
  if (all[0] !== 1 || all.length < 78 + 16) throw new Error('Unknown transmission version or a truncated block.');
  const { kty, crv, x, y, d } = privJwk;
  const priv = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, ECDH, false, ['deriveBits']);
  const epk = all.slice(1, 66), iv = all.slice(66, 78), ct = all.slice(78);
  const pub = await crypto.subtle.importKey('raw', epk, ECDH, false, []);
  const key = await aesKey(priv, pub, epk);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(pt);
}
