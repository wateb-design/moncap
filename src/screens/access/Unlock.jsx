import { useState } from 'react';
import { Field, FormError } from '../../components/fields.jsx';
import { useSubmit } from '../../components/useSubmit.js';
import { useVault } from '../../state/VaultContext.jsx';
import { NewPassword, checkPassword } from './NewPassword.jsx';

function Forgotten({ onBack }) {
  const { reset } = useVault();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState({ first: '', second: '' });
  const { submit, error, busy } = useSubmit(async () => {
    checkPassword(password);
    await reset(code, password.first);
  }, 'Ce code n’est pas le bon.');
  return (
    <main className="access">
      <h1>Nouveau mot de passe</h1>
      <p>Tapez le code de sauvegarde que vous avez noté.</p>
      <form onSubmit={submit} noValidate>
        <Field label="Code de sauvegarde" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} onChange={(event) => setCode(event.target.value)} />
        <NewPassword value={password} onChange={setPassword} />
        <FormError>{error}</FormError>
        <button className="button" disabled={busy}>Changer et ouvrir</button>
      </form>
      <button type="button" className="link" onClick={onBack}>Retour</button>
    </main>
  );
}

export default function Unlock() {
  const { unlock, lockReason } = useVault();
  const [password, setPassword] = useState('');
  const [forgotten, setForgotten] = useState(false);
  const { submit, error, busy } = useSubmit(() => unlock(password));
  if (forgotten) return <Forgotten onBack={() => setForgotten(false)} />;
  return (
    <main className="access brand centered">
      <img src="/icon.svg" alt="" width="72" height="72" />
      <h1>MonCap</h1>
      {lockReason && <p>{lockReason}</p>}
      <form onSubmit={submit} noValidate>
        <Field label="Mot de passe" type="password" autoComplete="current-password" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} />
        <FormError>{error}</FormError>
        <button className="button light" disabled={busy}>{busy ? 'Ouverture…' : 'Ouvrir'}</button>
      </form>
      <button type="button" className="link" onClick={() => setForgotten(true)}>J’ai oublié mon mot de passe</button>
    </main>
  );
}
