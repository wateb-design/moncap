import { useState } from 'react';
import { Field, FormError } from '../components/fields.jsx';
import { PageHead } from '../components/ui.jsx';
import { useSubmit } from '../components/useSubmit.js';
import { formatDate } from '../domain/format.js';
import { useVault } from '../state/VaultContext.jsx';
import { NewPassword, checkPassword } from './access/NewPassword.jsx';
import RestoreForm from './access/RestoreForm.jsx';

function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function PasswordForm() {
  const { changePassword, notify } = useVault();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState({ first: '', second: '' });
  const { submit, error, busy } = useSubmit(async () => {
    checkPassword(password);
    await changePassword(current, password.first);
    setCurrent('');
    setPassword({ first: '', second: '' });
    notify('Mot de passe changé');
  }, 'Le mot de passe actuel est incorrect.');
  return (
    <form onSubmit={submit} noValidate>
      <Field label="Mot de passe actuel" type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
      <NewPassword value={password} onChange={setPassword} />
      <FormError>{error}</FormError>
      <button className="button soft" disabled={busy}>Changer le mot de passe</button>
    </form>
  );
}

export default function Security({ today }) {
  const { data, exportBackup, renewCode, notify } = useVault();
  const { lastBackup } = data.settings;
  const backup = useSubmit(async () => {
    download(await exportBackup(), `moncap-sauvegarde-${today}.json`);
    notify('Fichier de sauvegarde créé');
  });
  const renew = useSubmit(renewCode);
  return (
    <>
      <PageHead title="Sauvegarde et sécurité" back="reglages" />
      <form className="panel" onSubmit={backup.submit}>
        <p className="muted">Dernière sauvegarde</p>
        <p className="figure">{lastBackup ? formatDate(lastBackup) : 'Aucune'}</p>
        <p className="muted">Le fichier est chiffré. Gardez-en une copie hors du téléphone : ordinateur, clé USB ou un proche.</p>
        <FormError>{backup.error}</FormError>
        <button className="button" disabled={backup.busy}>Sauvegarder maintenant</button>
      </form>
      <details>
        <summary>Restaurer une sauvegarde</summary>
        <p className="late">Les données actuelles de cet appareil seront remplacées. Sauvegardez-les d’abord si vous en avez besoin.</p>
        <RestoreForm onDone={() => { window.location.hash = 'accueil'; }} />
      </details>
      <details>
        <summary>Changer le mot de passe</summary>
        <PasswordForm />
      </details>
      <details>
        <summary>Créer un nouveau code de sauvegarde</summary>
        <form onSubmit={renew.submit}>
          <p>Utile si vous avez perdu l’ancien. Vos anciens fichiers de sauvegarde s’ouvriront toujours avec l’ancien code : refaites donc une sauvegarde ensuite.</p>
          <FormError>{renew.error}</FormError>
          <button className="button soft" disabled={renew.busy}>Créer un nouveau code</button>
        </form>
      </details>
      <p className="notice plain">
        <span><b>Mot de passe et code perdus ?</b><small>Personne ne peut récupérer vos données, pas même nous. Elles ne quittent jamais votre appareil.</small></span>
      </p>
    </>
  );
}
