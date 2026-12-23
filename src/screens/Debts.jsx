import { useState } from 'react';
import { Segmented } from '../components/fields.jsx';
import { PageHead, Progress } from '../components/ui.jsx';
import { formatDue, formatMoney } from '../domain/format.js';
import { findCategory, paidOn, remainingOn } from '../domain/ledger.js';
import { useVault } from '../state/VaultContext.jsx';

export default function Debts({ today, open }) {
  const { data } = useVault();
  const [direction, setDirection] = useState('owe');
  const owe = direction === 'owe';
  const debts = data.debts
    .filter((debt) => debt.direction === direction)
    .map((debt) => ({ ...debt, paid: paidOn(data, debt), remaining: remainingOn(data, debt) }));
  const active = debts.filter((debt) => debt.remaining > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const settled = debts.filter((debt) => debt.remaining <= 0);
  return (
    <>
      <PageHead title="Dettes" />
      <Segmented label="Sens" options={[['owe', 'Je dois'], ['owed', 'On me doit']]} value={direction} onChange={setDirection} />
      <section>
        <p className="muted">{owe ? 'Reste à payer' : 'Reste à recevoir'}</p>
        <p className="figure">{formatMoney(active.reduce((total, debt) => total + debt.remaining, 0))}</p>
        {!active.length && <p className="empty">{owe ? 'Vous ne devez rien.' : 'Personne ne vous doit d’argent.'}</p>}
        <ul className="cards">
          {active.map((debt) => (
            <li key={debt.id}>
              <div className="card-head"><h2>{debt.person}</h2><b>{formatMoney(debt.remaining)}</b></div>
              <p className="muted">
                {findCategory(data, 'debt', debt.categoryId)?.name} ·{' '}
                <span className={debt.dueDate < today ? 'late' : ''}>{formatDue(debt.dueDate, today)}</span>
              </p>
              <Progress value={debt.paid} total={debt.amount} />
              <p className="muted">{formatMoney(debt.paid)} {owe ? 'remboursés' : 'reçus'} sur {formatMoney(debt.amount)}</p>
              <div className="actions">
                <button type="button" className="button soft" onClick={() => open({ name: 'repay', debtId: debt.id })}>
                  {owe ? 'Rembourser' : 'Noter un remboursement'}
                </button>
                <button type="button" className="button soft" onClick={() => open({ name: 'debtDetail', debtId: debt.id })} aria-label={`Modifier : ${debt.person}`}>
                  Modifier
                </button>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" className="button" onClick={() => open({ name: 'debt', direction })}>
          {owe ? 'Ajouter une dette' : 'Ajouter un prêt'}
        </button>
      </section>
      {settled.length > 0 && (
        <section>
          <h2>Terminées</h2>
          <ul className="list">
            {settled.map((debt) => (
              <li key={debt.id}>
                <button type="button" className="row" onClick={() => open({ name: 'debtDetail', debtId: debt.id })}>
                  <span>{debt.person}</span><b>{formatMoney(debt.amount)}</b>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
