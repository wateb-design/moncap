import { Field } from '../../components/fields.jsx';
import { RuleError } from '../../domain/commands.js';
import { MIN_PASSWORD_LENGTH } from '../../storage/vault.js';

export function checkPassword({ first, second }) {
  if (first.length < MIN_PASSWORD_LENGTH) throw new RuleError(`Au moins ${MIN_PASSWORD_LENGTH} caractères.`);
  if (first !== second) throw new RuleError('Les deux mots de passe sont différents.');
}

export function NewPassword({ value, onChange }) {
  const set = (key) => (event) => onChange({ ...value, [key]: event.target.value });
  return (
    <>
      <Field label="Nouveau mot de passe" type="password" autoComplete="new-password" hint={`${MIN_PASSWORD_LENGTH} caractères au minimum. Une petite phrase est plus sûre.`} value={value.first} onChange={set('first')} />
      <Field label="Encore une fois" type="password" autoComplete="new-password" value={value.second} onChange={set('second')} />
    </>
  );
}
