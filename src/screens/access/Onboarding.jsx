import { useState } from 'react';
import DayGrid from '../../components/DayGrid.jsx';
import { FormError, MoneyField } from '../../components/fields.jsx';
import { useSubmit } from '../../components/useSubmit.js';
import { RuleError } from '../../domain/commands.js';
import { addDays } from '../../domain/dates.js';
import { createData } from '../../domain/model.js';
import { useVault } from '../../state/VaultContext.jsx';
import { NewPassword, checkPassword } from './NewPassword.jsx';
import RestoreForm from './RestoreForm.jsx';

export default function Onboarding({ today }) {
  const { create } = useVault();
  const [step, setStep] = useState('welcome');
  const [password, setPassword] = useState({ first: '', second: '' });
  const [openingBalance, setOpeningBalance] = useState(0);
  const [dailyEstimate, setDailyEstimate] = useState(0);
  const secure = useSubmit(() => { checkPassword(password); setStep('start'); });
  const start = useSubmit(async () => {
    if (!dailyEstimate) throw new RuleError('Indiquez ce que vous dépensez par jour, même à peu près.');
    await create(password.first, createData({ today, openingBalance, dailyEstimate }));
  });

  if (step === 'welcome') {
    return (
      <main className="access brand">
        <h1>Combien puis-je dépenser quand je ne sais pas quand l’argent rentrera ?</h1>
        <DayGrid covered={17} dueDates={new Set([addDays(today, 6), addDays(today, 13)])} today={today} />
        <p>MonCap compte les jours que vous pouvez tenir. Pas de compte à créer, et vos chiffres restent sur votre appareil.</p>
        <div className="access-actions">
          <button type="button" className="button light" onClick={() => setStep('password')}>Commencer</button>
          <button type="button" className="link" onClick={() => setStep('restore')}>J’ai déjà une sauvegarde</button>
        </div>
      </main>
    );
  }
  if (step === 'restore') {
    return (
      <main className="access">
        <h1>Retrouver mes données</h1>
        <p>Il faut le fichier de sauvegarde et le code que vous avez noté.</p>
        <RestoreForm />
        <button type="button" className="link" onClick={() => setStep('welcome')}>Retour</button>
      </main>
    );
  }
  if (step === 'password') {
    return (
      <main className="access">
        <h1>Choisissez un mot de passe</h1>
        <p>Il sera demandé à chaque ouverture et protège vos données.</p>
        <form onSubmit={secure.submit} noValidate>
          <NewPassword value={password} onChange={setPassword} />
          <FormError>{secure.error}</FormError>
          <button className="button">Continuer</button>
        </form>
      </main>
    );
  }
  return (
    <main className="access">
      <h1>Votre point de départ</h1>
      <p>Des montants approximatifs suffisent.</p>
      <form onSubmit={start.submit} noValidate>
        <MoneyField large autoFocus label="Argent que vous avez aujourd’hui" value={openingBalance} onChange={setOpeningBalance} />
        <MoneyField label="Ce que vous dépensez par jour, sans le loyer ni les factures" value={dailyEstimate} onChange={setDailyEstimate} />
        <FormError>{start.error}</FormError>
        <button className="button" disabled={start.busy}>{start.busy ? 'Chiffrement…' : 'Voir combien de jours je peux tenir'}</button>
      </form>
    </main>
  );
}
