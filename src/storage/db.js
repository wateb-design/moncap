// Un seul enregistrement chiffré dans IndexedDB.
const DB_NAME = 'moncap';
const STORE = 'vault';
const KEY = 'main';

export class ConflictError extends Error {}

let connection;
const open = () => {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      connection = undefined;
      reject(request.error);
    };
  });
  return connection;
};

export async function readVault() {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(KEY);
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error);
  });
}

// Lecture et écriture dans la même transaction : si un autre onglet a enregistré
// entre-temps, on refuse au lieu d'écraser son travail.
export async function writeVault(vault, expectedRevision) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite', { durability: 'strict' });
    const store = transaction.objectStore(STORE);
    let conflict = false;
    const request = store.get(KEY);
    request.onsuccess = () => {
      if ((request.result?.revision ?? 0) !== expectedRevision) {
        conflict = true;
        transaction.abort();
        return;
      }
      store.put(vault, KEY);
    };
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(conflict ? new ConflictError() : transaction.error);
  });
}
