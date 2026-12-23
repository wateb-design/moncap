import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { updateSettings } from '../domain/commands.js';
import { toIso } from '../domain/dates.js';
import { isCryptoAvailable } from '../storage/crypto.js';
import { ConflictError } from '../storage/db.js';
import * as vault from '../storage/vault.js';

const VaultContext = createContext(null);
export const useVault = () => use(VaultContext);

const LOCK_AFTER_MS = 5 * 60_000;

// status : loading, unsupported, broken, new, locked, open
export function VaultProvider({ children }) {
  const [status, setStatus] = useState('loading');
  const [data, setData] = useState(null);
  const [code, setCode] = useState(null);
  const [toast, setToast] = useState(null);
  const [saveError, setSaveError] = useState(false);
  const [lockReason, setLockReason] = useState('');
  const session = useRef(null);
  const current = useRef(null);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    if (!isCryptoAvailable()) {
      setStatus('unsupported');
      return;
    }
    vault.vaultExists().then(
      (exists) => setStatus(exists ? 'locked' : 'new'),
      () => setStatus('broken'),
    );
  }, []);

  const lock = useCallback((reason = '') => {
    // On attend les enregistrements en cours avant d'oublier la clé.
    queue.current = queue.current.then(() => {
      session.current = null;
      current.current = null;
      setData(null);
      setCode(null);
      setToast(null);
      setSaveError(false);
      setLockReason(reason);
      setStatus('locked');
    });
  }, []);

  // Toutes les écritures passent ici, l'une après l'autre.
  const enqueue = useCallback((task) => {
    const result = queue.current.then(task);
    queue.current = result.then(() => {}, () => {});
    return result;
  }, []);

  const store = useCallback(
    (next) => {
      current.current = next;
      setData(next);
      enqueue(async () => {
        if (!session.current) return;
        try {
          session.current = await vault.saveData(session.current, next);
          setSaveError(false);
        } catch (error) {
          if (error instanceof ConflictError) {
            lock('MonCap a été modifié dans un autre onglet. Rouvrez-le ici pour continuer.');
          } else {
            setSaveError(true);
          }
        }
      });
    },
    [enqueue, lock],
  );

  const openWith = useCallback((result) => {
    session.current = result.session;
    current.current = result.data;
    setData(result.data);
    setCode(result.code ?? null);
    setLockReason('');
    setStatus('open');
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  // Applique une commande du domaine. Une RuleError remonte au formulaire.
  const run = useCallback(
    (command, message) => {
      const previous = current.current;
      store(command(previous));
      // Sans message, on retire aussi l'ancien « Annuler », qui effacerait ce changement.
      setToast(message ? { message, undo: () => store(previous) } : null);
    },
    [store],
  );

  const actions = useMemo(
    () => ({
      run,
      lock,
      notify: (message) => setToast({ message }),
      closeToast: () => setToast(null),
      retrySave: () => store(current.current),
      create: async (password, initial) => openWith(await vault.createVault(password, initial)),
      unlock: async (password) => openWith(await vault.unlockVault(password)),
      reset: async (secret, password) => openWith(await vault.resetPassword(secret, password)),
      restore: async (text, secret, password) => {
        const result = await vault.restoreBackup(text, secret, password);
        openWith(result);
        run((value) => updateSettings(value, { codeSaved: true }));
      },
      changePassword: (before, after) =>
        enqueue(async () => {
          session.current = await vault.changePassword(session.current, before, after);
        }),
      renewCode: () =>
        enqueue(async () => {
          const result = await vault.renewCode(session.current);
          session.current = result.session;
          setCode(result.code);
          setToast(null);
          store(updateSettings(current.current, { codeSaved: false }));
        }),
      confirmCode: () => {
        setCode(null);
        run((value) => updateSettings(value, { codeSaved: true }));
      },
      exportBackup: async () => {
        run((value) => updateSettings(value, { lastBackup: toIso(new Date()) }));
        return enqueue(() => vault.createBackup(session.current));
      },
    }),
    [run, lock, store, openWith, enqueue],
  );

  // Verrouillage après cinq minutes en arrière-plan.
  useEffect(() => {
    if (status !== 'open') return undefined;
    let hiddenAt = null;
    const onChange = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > LOCK_AFTER_MS) lock();
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [status, lock]);

  const value = useMemo(
    () => ({ status, data, code, toast, saveError, lockReason, ...actions }),
    [status, data, code, toast, saveError, lockReason, actions],
  );
  return <VaultContext value={value}>{children}</VaultContext>;
}
