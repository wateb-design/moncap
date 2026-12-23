import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { ConflictError, readVault } from '../src/storage/db.js';
import * as vault from '../src/storage/vault.js';
import { createData } from '../src/domain/model.js';

const data = createData({ today: '2026-12-23', openingBalance: 123_456, dailyEstimate: 2_000 });
let created;
beforeEach(async () => {
  const db = await new Promise((resolve) => {
    const request = indexedDB.open('moncap', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('vault');
    request.onsuccess = () => resolve(request.result);
  });
  await new Promise((resolve) => {
    const transaction = db.transaction('vault', 'readwrite');
    transaction.objectStore('vault').clear();
    transaction.oncomplete = resolve;
  });
  db.close();
  created = await vault.createVault('secret-1', data);
});

it('ne laisse aucun montant lisible sur l’appareil', async () => {
  expect(JSON.stringify(await readVault())).not.toMatch(/123456|operations|expense/);
});

it('ouvre avec le bon mot de passe seulement', async () => {
  expect((await vault.unlockVault('secret-1')).data).toEqual(data);
  await expect(vault.unlockVault('secret-2')).rejects.toBeInstanceOf(vault.WrongSecretError);
});

it('le code définit un nouveau mot de passe', async () => {
  await vault.resetPassword(created.code.toLowerCase().replaceAll('-', ' '), 'nouveau');
  expect((await vault.unlockVault('nouveau')).data).toEqual(data);
  await expect(vault.unlockVault('secret-1')).rejects.toBeInstanceOf(vault.WrongSecretError);
});

it('restaure une sauvegarde avec le code, pas avec le mot de passe', async () => {
  const file = vault.createBackup(created.session);
  expect(file).not.toMatch(/123456|passwordSlot/);
  await vault.saveData(created.session, { ...data, operations: [] });
  await expect(vault.restoreBackup(file, 'secret-1', 'autre-1')).rejects.toBeInstanceOf(vault.WrongSecretError);
  await vault.restoreBackup(file, created.code, 'autre-1');
  expect((await vault.unlockVault('autre-1')).data).toEqual(data);
});

it('refuse un fichier étranger', async () => {
  await expect(vault.restoreBackup('bonjour', created.code, 'autre-1')).rejects.toBeInstanceOf(vault.BackupFileError);
});

it('refuse d’écraser le travail d’un autre onglet', async () => {
  await vault.saveData(created.session, data);
  await expect(vault.saveData(created.session, data)).rejects.toBeInstanceOf(ConflictError);
});

it('un nouveau code remplace l’ancien', async () => {
  const { code } = await vault.renewCode(created.session);
  await expect(vault.resetPassword(created.code, 'nouveau')).rejects.toBeInstanceOf(vault.WrongSecretError);
  await vault.resetPassword(code, 'nouveau');
});
