// Development-only TOTP helper for seeded staff test accounts.
// Strictly used in local development when import.meta.env.DEV is true.

export const DEV_STAFF_SECRETS = {
  'guidance.one@example.test': 'LYTWDANUXHFOBZV6BHL2DMFYBRYNLSHY',
  'admin.one@example.test': '3JORNPGNDACBJT2KXDHY5GGARTSQIPLN',
};

export const DEV_FIXED_CODE = '123456';

function base32ToBytes(base32) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = base32.replace(/=+$/, '').replace(/\s+/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) throw new Error(`Invalid base32 char: ${ch}`);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export async function computeDevTotp(secretBase32, atMs = Date.now(), digits = 6) {
  const counter = Math.floor(atMs / 1000 / 30);
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setBigUint64(0, BigInt(counter));
  const keyBytes = base32ToBytes(secretBase32);
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, buf);
  const hmac = new Uint8Array(sig);
  const offset = hmac[hmac.length - 1] & 0x0f;
  const view2 = new DataView(sig);
  const code = (view2.getUint32(offset) & 0x7fffffff) % 10 ** digits;
  return String(code).padStart(digits, '0');
}

export function getDevStaffSecret(email) {
  return DEV_STAFF_SECRETS[email?.toLowerCase()] ?? null;
}

