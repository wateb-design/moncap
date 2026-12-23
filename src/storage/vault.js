import {
  WrongSecretError,
  decryptJson,
  encryptJson,
  generateCode,
  generateDataKey,
  normalizeCode,
  openKey,
  sealKey,
} from './crypto.js';
import { readVault, writeVault } from './db.js';
import { DATA_VERSION } from '../domain/model.js';

const BACKUP_FORMAT = 'moncap-backup';
export const MIN_PASSWORD_LENGTH = 6;

export class BackupFileError extends Error {}

export const vaultExists = async () => Boolean(await readVault());

const persist = async (vault) => {
  const next = { ...vault, revision: vault.revision + 1 };
  await writeVault(next, vault.revision);
  return next;
};

// Une session garde la clé en mémoire seulement : fermer l'application la perd.
export async function createVault(password, data) {
  const key = await generateDataKey();
  const code = generateCode();
  const vault = await persist({
    revision: 0,
    passwordSlot: await sealKey(key, password),
    codeSlot: await sealKey(key, normalizeCode(code)),
    body: await encryptJson(key, data),
  });
  return { session: { key, vault }, data, code };
}

export async function unlockVault(password) {
  const vault = await readVault();
  const key = await openKey(vault.passwordSlot, password);
  return { session: { key, vault }, data: await decryptJson(key, vault.body) };
}

export async function resetPassword(code, password) {
  const vault = await readVault();
  const key = await openKey(vault.codeSlot, normalizeCode(code));
  const data = await decryptJson(key, vault.body);
  const next = await persist({ ...vault, passwordSlot: await sealKey(key, password) });
  return { session: { key, vault: next }, data };
}

export async function saveData(session, data) {
  const body = await encryptJson(session.key, data);
  return { ...session, vault: await persist({ ...session.vault, body }) };
}

export async function changePassword(session, current, password) {
  await openKey(session.vault.passwordSlot, current);
  const passwordSlot = await sealKey(session.key, password);
  return { ...session, vault: await persist({ ...session.vault, passwordSlot }) };
}

export async function renewCode(session) {
  const code = generateCode();
  const codeSlot = await sealKey(session.key, normalizeCode(code));
  return { session: { ...session, vault: await persist({ ...session.vault, codeSlot }) }, code };
}

// Le fichier ne contient pas la serrure du mot de passe : seul le code l'ouvre.
export const createBackup = ({ vault }) =>
  JSON.stringify({
    format: BACKUP_FORMAT,
    version: 1,
    createdAt: new Date().toISOString(),
    codeSlot: vault.codeSlot,
    body: vault.body,
  });

export async function restoreBackup(text, code, password) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new BackupFileError('Ce fichier n’est pas une sauvegarde MonCap.');
  }
  if (backup?.format !== BACKUP_FORMAT || !backup.codeSlot || !backup.body) {
    throw new BackupFileError('Ce fichier n’est pas une sauvegarde MonCap.');
  }
  const key = await openKey(backup.codeSlot, normalizeCode(code));
  let data;
  try {
    data = await decryptJson(key, backup.body);
  } catch {
    throw new BackupFileError('Ce fichier est abîmé.');
  }
  if (backup.version > 1 || data.version > DATA_VERSION) {
    throw new BackupFileError('Cette sauvegarde vient d’une version plus récente de MonCap.');
  }
  const current = await readVault();
  const vault = await persist({
    revision: current?.revision ?? 0,
    passwordSlot: await sealKey(key, password),
    codeSlot: backup.codeSlot,
    body: backup.body,
  });
  return { session: { key, vault }, data };
}

export { WrongSecretError };
