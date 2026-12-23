import { useState } from 'react';
import DayGrid from '../components/DayGrid.jsx';
import { Segmented } from '../components/fields.jsx';
import Icon from '../components/Icon.jsx';
import { DueRow } from '../components/ui.jsx';
import { addDays, daysBetween } from '../domain/dates.js';
import { formatDate, formatDays, formatMoney } from '../domain/format.js';
import {
  HORIZON_DAYS, available, dailyAllowance, dailySpending, daysCovered, dueItems, paymentsByDate, savedIn,
} from '../domain/ledger.js';
import { useVault } from '../state/VaultContext.jsx';

const BACKUP_REMINDER_DAYS = 7;

function BackupReminder({ settings, today }) {
  const since = daysBetween(settings.lastBackup ?? settings.createdOn, today);
  if (since < BACKUP_REMINDER_DAYS) return null;
  return (
    <a className="notice" href="#securite">
      <span>
        <b>Pensez à sauvegarder</b>
        <small>
          {settings.lastBackup ? `Dernière sauvegarde le ${formatDate(settings.lastBackup)}.` : 'Vous n’avez encore aucune sauvegarde.'}
        </small>
      </span>
      <Icon name="next" />
    </a>
  );
}

export default function Home({ today, onSettle }) {
  const { data } = useVault();
  const [horizon, setHorizon] = useState(30);
  const days = daysCovered(data, today);
  const daily = dailySpending(data, today).amount;
  const allowance = dailyAllowance(data, today, horizon);
  const items = dueItems(data);
  const free = available(data);
  const overAYear = days >= HORIZON_DAYS;

  let until = `Jusqu’au ${formatDate(addDays(today, days))}, même sans nouvelle rentrée d’argent.`;
  if (overAYear) until = 'Même sans nouvelle rentrée d’argent.';
  if (days === 0) until = 'L’argent disponible ne couvre pas ce qu’il faut payer.';

  return (
    <div className="home">
      <section className="hero">
        <header>
          <h1>MonCap</h1>
          <a className="icon-button" href="#reglages" aria-label="Réglages"><Icon name="settings" /></a>
        </header>
        <p>Vous pouvez tenir</p>
        <p className="hero-days">{overAYear ? '1 an et plus' : formatDays(days)}</p>
        <p className="hero-note">{until}</p>
        <DayGrid covered={days} dueDates={new Set(paymentsByDate(data, today, 30).keys())} today={today} />
        <p className="hero-note">Un motif plein est un jour couvert. En rouge, un jour où vous devez payer.</p>
        <dl className="hero-split">
          <div><dt>Disponible</dt><dd>{formatMoney(free)}</dd></div>
          <div><dt>Mis de côté</dt><dd>{formatMoney(savedIn(data))}</dd></div>
          <div><dt>Solde</dt><dd>{formatMoney(free + savedIn(data))}</dd></div>
        </dl>
      </section>
      <div className="home-side">
        <BackupReminder settings={data.settings} today={today} />
        <section>
          <h2>Combien dépenser par jour ?</h2>
          <p className="muted">Pour tenir pendant :</p>
          <Segmented label="Durée" options={[[7, '7 jours'], [15, '15 jours'], [30, '30 jours']]} value={horizon} onChange={setHorizon} />
          <p className="figure">{formatMoney(allowance)} <span>par jour</span></p>
          <p className="muted">
            Les échéances de la période sont déjà retirées.{' '}
            {daily > 0 && `Votre dépense habituelle est de ${formatMoney(daily)} par jour${allowance < daily ? ', c’est plus' : ''}.`}
          </p>
        </section>
        <section>
          <h2>Échéances proches</h2>
          {items.length ? (
            <ul className="list">
              {items.slice(0, 5).map((item) => <DueRow key={item.id} item={item} today={today} onSettle={onSettle} />)}
            </ul>
          ) : (
            <p className="empty">Rien à payer pour l’instant. Notez un loyer ou une dette pour les retrouver ici.</p>
          )}
        </section>
      </div>
    </div>
  );
}
