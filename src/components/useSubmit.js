import { useState } from 'react';
import { RuleError } from '../domain/commands.js';
import { BackupFileError, WrongSecretError } from '../storage/vault.js';

// Exécute une action de formulaire et traduit les erreurs attendues en message.
export function useSubmit(action, wrongSecret = 'Mot de passe incorrect.') {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (failure) {
      if (failure instanceof WrongSecretError) setError(wrongSecret);
      else if (failure instanceof RuleError || failure instanceof BackupFileError) {
        setError(failure.message);
      } else {
        console.error(failure);
        setError('Une erreur est survenue. Réessayez.');
      }
    } finally {
      setBusy(false);
    }
  };
  return { submit, error, busy };
}
