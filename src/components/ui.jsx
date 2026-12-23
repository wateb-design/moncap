import { formatDate, formatDue, formatMoney } from '../domain/format.js';
import { costOf, findCategory } from '../domain/ledger.js';
import { OPERATION_TYPES } from '../domain/model.js';
import Icon from './Icon.jsx';

export function PageHead({ title, back }) {
  return (
    <header className="page-head">
      {back && (
        <a className="icon-button" href={`#${back}`} aria-label="Retour">
          <Icon name="back" />
        </a>
      )}
      <h1>{title}</h1>
    </header>
  );
}

export const Progress = ({ value, total }) => (
  <div className="progress" aria-hidden="true">
    <i style={{ width: `${total ? Math.min(100, (value / total) * 100) : 0}%` }} />
  </div>
);

export function DueRow({ item, today, onSettle }) {
  const action = item.outgoing ? 'Payer' : 'Reçu';
  return (
    <li className="row">
      <span>
        {item.label}
        <small className={item.date < today ? 'late' : ''}>
          {formatDue(item.date, today)}
          {item.monthly && ', chaque mois'}
        </small>
      </span>
      <b>
        {item.outgoing ? '−' : '+'}
        {formatMoney(item.amount)}
      </b>
      <button
        type="button"
        className="button soft small"
        onClick={() => onSettle(item)}
        aria-label={`${action} : ${item.label}`}
      >
        {action}
      </button>
    </li>
  );
}

const CATEGORY_KIND = { income: 'income', expense: 'expense', saved: 'saving', withdrawn: 'saving' };

export function OperationRow({ data, operation, onOpen }) {
  const { label, sign } = OPERATION_TYPES[operation.type];
  const kind = CATEGORY_KIND[operation.type];
  const context = kind
    ? findCategory(data, kind, operation.categoryId)?.name
    : data.debts.find((debt) => debt.id === operation.debtId)?.person;
  const title = operation.note || context || label;
  const detail = operation.note && context ? context : label;
  return (
    <li>
      <button type="button" className="row" onClick={() => onOpen(operation)}>
        <span>
          {title}
          <small>
            {formatDate(operation.date, { day: 'numeric', month: 'short' })}
            {detail !== title && ` · ${detail}`}
            {operation.fee > 0 && ` · dont ${formatMoney(operation.fee)} de frais`}
          </small>
        </span>
        <b>
          {{ 1: '+', '-1': '−' }[sign]}
          {formatMoney(costOf(operation))}
        </b>
      </button>
    </li>
  );
}
