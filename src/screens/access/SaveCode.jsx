import { useEffect, useState } from 'react';
import { Checkbox, FormError } from '../../components/fields.jsx';
import { useSubmit } from '../../components/useSubmit.js';
import { RuleError } from '../../domain/commands.js';
import { useVault } from '../../state/VaultContext.jsx';

// Le code n'est gardé nulle part. S'il n'a pas été confirmé, on en crée un autre.
export default function SaveCode() {
  const { code, renewCode, confirmCode } = useVault();
  const [noted, setNoted] = useState(false);
  useEffect(() => {
    if (!code) renewCode();
  }, [code, renewCode]);
  const { submit, error } = useSubmit(() => {
    if (!noted) throw new RuleError('Cochez la case une fois le code noté.');
    confirmCode();
  });
  return (
    <main className="access">
      <h1>Notez ce code sur un papier</h1>
      <p>Avec lui, vous retrouvez vos données si vous oubliez le mot de passe ou changez de téléphone. Il ne sera plus affiché.</p>
      <p className="code">{code?.split('-').map((part) => <span key={part}>{part}</span>)}</p>
      <form onSubmit={submit}>
        <Checkbox checked={noted} onChange={setNoted}>J’ai noté le code. Sans lui ni mot de passe, mes données sont perdues.</Checkbox>
        <FormError>{error}</FormError>
        <button className="button" disabled={!code}>Continuer</button>
      </form>
    </main>
  );
}
