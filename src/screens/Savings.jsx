import { OperationRow, PageHead, Progress } from '../components/ui.jsx';
import { formatMoney } from '../domain/format.js';
import { savedIn } from '../domain/ledger.js';
import { useVault } from '../state/VaultContext.jsx';

export default function Savings({ open }) {
  const { data } = useVault();
  const pots = data.categories.saving
    .map((category) => ({ ...category, total: savedIn(data, category.id) }))
    .filter((category) => !category.hidden || category.total > 0);
  const history = data.operations
    .filter((operation) => ['saved', 'withdrawn'].includes(operation.type))
    .reverse();
  return (
    <>
      <PageHead title="Épargne" />
      <section>
        <p className="muted">Mis de côté</p>
        <p className="figure">{formatMoney(savedIn(data))}</p>
        <p className="muted">Cet argent reste à vous, mais ne compte plus dans le disponible.</p>
        <ul className="cards">
          {pots.map(({ total, ...category }) => (
            <li key={category.id}>
              <div className="card-head"><h2>{category.name}</h2><b>{formatMoney(total)}</b></div>
              {category.goal > 0 ? (
                <>
                  <Progress value={total} total={category.goal} />
                  <p className="muted">
                    Objectif : {formatMoney(category.goal)}
                    {total >= category.goal ? ', atteint' : `, encore ${formatMoney(category.goal - total)}`}
                  </p>
                </>
              ) : <p className="muted">Sans objectif</p>}
              <div className="actions">
                <button type="button" className="button soft" onClick={() => open({ name: 'savings', type: 'saved', categoryId: category.id })}>Verser</button>
                {total > 0 && <button type="button" className="button soft" onClick={() => open({ name: 'savings', type: 'withdrawn', categoryId: category.id })}>Retirer</button>}
                <button type="button" className="button soft" onClick={() => open({ name: 'category', kind: 'saving', category })}>Objectif</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
      {history.length > 0 && (
        <section>
          <h2>Versements et retraits</h2>
          <ul className="list">
            {history.map((operation) => (
              <OperationRow key={operation.id} data={data} operation={operation} onOpen={(value) => open({ name: 'operationDetail', operation: value })} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
