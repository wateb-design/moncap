import { useState } from 'react';
import { Field, FormError } from '../../components/fields.jsx';
import { useSubmit } from '../../components/useSubmit.js';
import { RuleError } from '../../domain/commands.js';
import { useVault } from '../../state/VaultContext.jsx';
import { NewPassword, checkPassword } from './NewPassword.jsx';

export default function RestoreForm({ onDone }) {
  const { restore } = useVault();
  const [file, setFile] = useState(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState({ first: '', second: '' });
  const { submit, error, busy } = useSubmit(async () => {
    if (!file) throw new RuleError('Choisissez le fichier de sauvegarde.');
    checkPassword(password);
    await restore(await file.text(), code, password.first);
    onDone?.();
  }, 'Ce code n’ouvre pas ce fichier.');
  return (
    <form onSubmit={submit} noValidate>
      <Field label="Fichier de sauvegarde" type="file" onChange={(event) => setFile(event.target.files[0] ?? null)} />
      <Field label="Code de sauvegarde" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" value={code} onChange={(event) => setCode(event.target.value)} />
      <NewPassword value={password} onChange={setPassword} />
      <FormError>{error}</FormError>
      <button className="button" disabled={busy}>{busy ? 'Ouverture…' : 'Restaurer mes données'}</button>
    </form>
  );
}
