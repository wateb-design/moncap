// Une clé aléatoire chiffre les données. Cette clé est elle-même enfermée deux fois :
// avec le mot de passe, et avec le code de sauvegarde. Changer l'un ne touche pas à l'autre.
const ITERATIONS = 600_000; // PBKDF2-SHA-256, recommandation OWASP
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans I, O, 0 ni 1
const CODE_LENGTH = 20; // 100 bits

export class WrongSecretError extends Error {}

export const isCryptoAvailable = () => Boolean(globalThis.crypto?.subtle);

const toBase64 = (bytes) => {
  let text = '';
  for (const byte of new Uint8Array(bytes)) text += String.fromCharCode(byte);
  return btoa(text);
};
const fromBase64 = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

export function generateCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  const letters = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('');
  return letters.match(/.{4}/g).join('-');
}

export const normalizeCode = (code) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

export const generateDataKey = () =>
  crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);

async function encryptBytes(key, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return { iv: toBase64(iv), data: toBase64(data) };
}

const decryptBytes = (key, box) =>
  crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(box.iv) }, key, fromBase64(box.data));

async function deriveKey(secret, salt, iterations) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret.normalize('NFC')),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function sealKey(dataKey, secret) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const wrapper = await deriveKey(secret, salt, ITERATIONS);
  const box = await encryptBytes(wrapper, await crypto.subtle.exportKey('raw', dataKey));
  return { salt: toBase64(salt), iterations: ITERATIONS, ...box };
}

export async function openKey(slot, secret) {
  const wrapper = await deriveKey(secret, fromBase64(slot.salt), slot.iterations);
  let raw;
  try {
    raw = await decryptBytes(wrapper, slot);
  } catch {
    throw new WrongSecretError();
  }
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', true, ['encrypt', 'decrypt']);
}

export const encryptJson = (key, value) =>
  encryptBytes(key, new TextEncoder().encode(JSON.stringify(value)));

export const decryptJson = async (key, box) =>
  JSON.parse(new TextDecoder().decode(await decryptBytes(key, box)));
