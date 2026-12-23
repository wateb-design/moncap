import { useState } from 'react';
import { Segmented } from '../components/fields.jsx';
import { DueRow, OperationRow, PageHead, Progress } from '../components/ui.jsx';
import { monthOf } from '../domain/dates.js';
import { formatDate, formatMoney } from '../domain/format.js';
import { dueItems, monthTotals } from '../domain/ledger.js';
import { useVault } from '../state/VaultContext.jsx';

const PAGE = 30;

export default function Moves({ today, open, onSettle }) {
  const { data } = useVault();
  const [type, setType] = useState('expense');
  const [limit, setLimit] = useState(PAGE);
  const income = type === 'income';
  const { total, byCategory } = monthTotals(data, type, monthOf(today));
  const planned = dueItems(data).filter((item) => item.kind === 'operation' && item.outgoing !== income);
  const history = data.operations
    .filter((operation) => operation.type === type && operation.status === 'done')
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <PageHead title="Mouvements" />
      <Segmented
        label="Type"
        options={[['expense', 'Sorties'], ['income', 'Entrées']]}
        value={type}
        onChange={(value) => { setType(value); setLimit(PAGE); }}
      />
      <section>
        <p className="muted">{income ? 'Reçu' : 'Dépensé'} en {formatDate(today, { month: 'long' })}</p>
        <p className="figure">{formatMoney(total)}</p>
        <ul className="bars">
          {byCategory.map((category) => (
            <li key={category.id}>
              <span>{category.name}</span><b>{formatMoney(category.total)}</b>
              <Progress value={category.total} total={byCategory[0].total} />
            </li>
          ))}
        </ul>
      </section>
      {planned.length > 0 && (
        <section>
          <h2>{income ? 'Attendu' : 'À payer'}</h2>
          <ul className="list">
            {planned.map((item) => <DueRow key={item.id} item={item} today={today} onSettle={onSettle} />)}
          </ul>
        </section>
      )}
      <section>
        <h2>Historique</h2>
        {history.length ? (
          <ul className="list">
            {history.slice(0, limit).map((operation) => (
              <OperationRow key={operation.id} data={data} operation={operation} onOpen={(value) => open({ name: 'operationDetail', operation: value })} />
            ))}
          </ul>
        ) : (
          <p className="empty">Rien pour l’instant. Touchez « Ajouter » pour commencer.</p>
        )}
        {history.length > limit && (
          <button type="button" className="button soft" onClick={() => setLimit(limit + PAGE)}>Voir la suite</button>
        )}
      </section>
    </>
  );
}
