import { useState } from 'react';
import * as commands from '../domain/commands.js';
import { addDays } from '../domain/dates.js';
import { formatDate, formatDays, formatMoney } from '../domain/format.js';
import {
  HORIZON_DAYS, available, costOf, daysCovered, findCategory, remainingOn, savedIn, suggestSplit,
} from '../domain/ledger.js';
import { OPERATION_TYPES, RESERVE_ID } from '../domain/model.js';
import { useVault } from '../state/VaultContext.jsx';
import { Checkbox, Chips, Field, FormError, MoneyField, Segmented } from './fields.jsx';
import Sheet from './Sheet.jsx';
import { useSubmit } from './useSubmit.js';

const visible = (data, kind, selected) =>
  data.categories[kind].filter((category) => !category.hidden || category.id === selected);

const daysText = (days) => (days >= HORIZON_DAYS ? 'plus d’un an' : formatDays(days));

function AddSheet({ open, close }) {
  const choices = [
    [{ name: 'operation', type: 'income' }, 'Entrée', 'Argent reçu ou attendu'],
    [{ name: 'operation', type: 'expense' }, 'Dépense', 'Payée ou à venir'],
    [{ name: 'debt', direction: 'owe' }, 'Dette ou prêt', 'Je dois, on me doit'],
    [{ name: 'savings', type: 'saved' }, 'Épargne', 'Mettre de côté'],
  ];
  return (
    <Sheet title="Que voulez-vous noter ?" onClose={close}>
      <div className="choices">
        {choices.map(([sheet, label, detail]) => (
          <button key={label} type="button" onClick={() => open(sheet)}>
            {label}
            <small>{detail}</small>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function OperationSheet({ type, operation, today, open, close }) {
  const { data, run } = useVault();
  const income = type === 'income';
  const [form, setForm] = useState(() => ({
    amount: 0,
    fee: 0,
    categoryId: visible(data, type)[0].id,
    status: 'done',
    date: today,
    note: '',
    monthly: false,
    ...operation,
    type,
  }));
  const set = (change) => setForm((previous) => ({ ...previous, ...change }));
  const planned = form.status === 'planned';

  const { submit, error, busy } = useSubmit(() => {
    run((value) => commands.recordOperation(value, form, today), 'Enregistré');
    if (income && !planned && !operation) open({ name: 'split', amount: form.amount });
    else close();
  });

  let preview = '';
  if (!income && form.amount > 0) {
    const after = commands.recordOperation(data, { ...form, date: today }, today);
    const before = daysCovered(data, today);
    const days = daysCovered(after, today);
    if (planned) preview = 'Cette dépense sera gardée dans vos échéances.';
    else if (available(after) < 0) preview = `Attention, il vous manquerait ${formatMoney(-available(after))}.`;
    else if (days < before) preview = `Vous pourrez tenir ${daysText(days)} au lieu de ${daysText(before)}.`;
    else preview = `Vous pourrez toujours tenir ${daysText(days)}.`;
  }

  return (
    <Sheet title={operation ? 'Modifier' : income ? 'Nouvelle entrée' : 'Nouvelle dépense'} onClose={close}>
      <form onSubmit={submit} noValidate>
        <MoneyField large autoFocus label="Montant" value={form.amount} onChange={(amount) => set({ amount })} />
        {!income && <p className="preview" aria-live="polite">{preview}</p>}
        <Segmented
          label="Situation"
          options={income ? [['done', 'Déjà reçu'], ['planned', 'Attendu']] : [['done', 'Déjà payé'], ['planned', 'À payer plus tard']]}
          value={form.status}
          onChange={(status) => set({ status })}
        />
        <Chips label="Catégorie" options={visible(data, type, form.categoryId)} value={form.categoryId} onChange={(categoryId) => set({ categoryId })} />
        {!income && <MoneyField label="Frais éventuels" value={form.fee} onChange={(fee) => set({ fee })} />}
        <Field label="Date" type="date" value={form.date} onChange={(event) => set({ date: event.target.value })} />
        {planned && <Checkbox checked={form.monthly} onChange={(monthly) => set({ monthly })}>Se répète chaque mois</Checkbox>}
        <Field label="Note, si besoin" maxLength={60} value={form.note} onChange={(event) => set({ note: event.target.value })} />
        <FormError>{error}</FormError>
        <button className="button" disabled={busy}>Enregistrer</button>
      </form>
    </Sheet>
  );
}

function SplitSheet({ amount, today, close }) {
  const { data, run } = useVault();
  const [split, setSplit] = useState(() => suggestSplit(data, amount));
  const rest = amount - split.essentials - split.debts - split.reserve;
  const step = amount >= 20_000 ? 500 : 100;
  const { submit, error } = useSubmit(() => {
    if (split.reserve) {
      run(
        (value) => commands.moveSavings(value, 'saved', RESERVE_ID, split.reserve, today),
        `${formatMoney(split.reserve)} mis en réserve`,
      );
    }
    close();
  });
  const slider = (key, label) => (
    <label className="slider">
      <span>{label}</span>
      <b>{formatMoney(split[key])}</b>
      <input
        type="range"
        min="0"
        max={amount}
        step={step}
        value={split[key]}
        onChange={(event) =>
          setSplit({ ...split, [key]: Math.min(Number(event.target.value), split[key] + rest) })
        }
      />
    </label>
  );
  return (
    <Sheet title="Répartir cette entrée" onClose={close}>
      <form onSubmit={submit}>
        <p>Voici une proposition pour {formatMoney(amount)}. Modifiez chaque part comme vous voulez.</p>
        {slider('essentials', 'Charges essentielles')}
        {slider('debts', 'Dettes')}
        {slider('reserve', 'Réserve')}
        <p className="total"><span>Reste libre</span><b>{formatMoney(rest)}</b></p>
        <p className="muted">Seule la réserve part dans votre épargne. Le reste est un repère et demeure disponible.</p>
        <FormError>{error}</FormError>
        <button className="button">Valider la répartition</button>
        <button type="button" className="button soft" onClick={close}>Tout garder disponible</button>
      </form>
    </Sheet>
  );
}

function DebtSheet({ direction, today, close }) {
  const { data, run } = useVault();
  const [form, setForm] = useState(() => ({
    direction, amount: 0, person: '', categoryId: visible(data, 'debt')[0].id,
    dueDate: addDays(today, 30), movesMoney: true,
  }));
  const set = (change) => setForm((previous) => ({ ...previous, ...change }));
  const owe = form.direction === 'owe';
  const { submit, error, busy } = useSubmit(() => {
    run((value) => commands.addDebt(value, form, today), 'Enregistré');
    close();
  });
  return (
    <Sheet title="Dette ou prêt" onClose={close}>
      <form onSubmit={submit} noValidate>
        <Segmented label="Sens" options={[['owe', 'Je dois'], ['owed', 'On me doit']]} value={form.direction} onChange={(value) => set({ direction: value })} />
        <MoneyField large autoFocus label="Montant" value={form.amount} onChange={(amount) => set({ amount })} />
        <Field label="Avec qui ?" maxLength={40} autoComplete="off" value={form.person} onChange={(event) => set({ person: event.target.value })} />
        <Chips label="Catégorie" options={visible(data, 'debt')} value={form.categoryId} onChange={(categoryId) => set({ categoryId })} />
        <Field label="À rembourser avant le" type="date" value={form.dueDate} onChange={(event) => set({ dueDate: event.target.value })} />
        <Checkbox checked={form.movesMoney} onChange={(movesMoney) => set({ movesMoney })}>
          {owe ? 'Je reçois cet argent aujourd’hui' : 'Je donne cet argent aujourd’hui'}
          <small>Décochez pour une ancienne dette ou un achat à crédit. Votre solde ne changera pas.</small>
        </Checkbox>
        <FormError>{error}</FormError>
        <button className="button" disabled={busy}>Enregistrer</button>
      </form>
    </Sheet>
  );
}

function RepaySheet({ debtId, today, close }) {
  const { data, run } = useVault();
  const [debt] = useState(() => data.debts.find((item) => item.id === debtId));
  const [remaining] = useState(() => remainingOn(data, debt));
  const [amount, setAmount] = useState(remaining);
  const { submit, error, busy } = useSubmit(() => {
    run((value) => commands.repayDebt(value, debtId, amount, today), 'Remboursement enregistré');
    close();
  });
  const missing = debt.direction === 'owe' ? amount - available(data) : 0;
  return (
    <Sheet title={debt.direction === 'owe' ? 'Rembourser' : 'Remboursement reçu'} onClose={close}>
      <form onSubmit={submit} noValidate>
        <p>{debt.person} : reste {formatMoney(remaining)}. Vous pouvez noter une partie seulement.</p>
        <MoneyField large autoFocus label="Montant" value={amount} onChange={setAmount} />
        <p className="preview" aria-live="polite">
          {missing > 0 && `Attention, il vous manquerait ${formatMoney(missing)}.`}
        </p>
        <FormError>{error}</FormError>
        <button className="button" disabled={busy}>Enregistrer</button>
      </form>
    </Sheet>
  );
}

function DebtDetailSheet({ debtId, close }) {
  const { data, run } = useVault();
  const [debt] = useState(() => data.debts.find((item) => item.id === debtId));
  const [dueDate, setDueDate] = useState(debt.dueDate);
  const { submit, error } = useSubmit(() => {
    run((value) => commands.changeDueDate(value, debtId, dueDate), 'Date modifiée');
    close();
  });
  return (
    <Sheet title={debt.person} onClose={close}>
      <form onSubmit={submit} noValidate>
        <Field label="À rembourser avant le" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
        <FormError>{error}</FormError>
        <button className="button">Enregistrer</button>
        <button
          type="button"
          className="button danger"
          onClick={() => {
            run((value) => commands.deleteDebt(value, debtId), 'Dette supprimée');
            close();
          }}
        >
          Supprimer la dette et ses remboursements
        </button>
      </form>
    </Sheet>
  );
}

function SavingsSheet({ type, categoryId, today, close }) {
  const { data, run } = useVault();
  const saving = type === 'saved';
  const [amount, setAmount] = useState(0);
  const [target, setTarget] = useState(categoryId ?? visible(data, 'saving')[0].id);
  const { submit, error, busy } = useSubmit(() => {
    run(
      (value) => commands.moveSavings(value, type, target, amount, today),
      saving ? 'Mis de côté' : 'Remis dans le disponible',
    );
    close();
  });
  const limit = saving ? available(data) : savedIn(data, target);
  return (
    <Sheet title={saving ? 'Mettre de côté' : 'Reprendre sur l’épargne'} onClose={close}>
      <form onSubmit={submit} noValidate>
        <p>{saving ? 'Disponible' : findCategory(data, 'saving', target).name} : {formatMoney(limit)}</p>
        <MoneyField large autoFocus label="Montant" value={amount} onChange={setAmount} />
        {saving && <Chips label="Où ?" options={visible(data, 'saving', target)} value={target} onChange={setTarget} />}
        <FormError>{error}</FormError>
        <button className="button" disabled={busy}>{saving ? 'Verser' : 'Retirer'}</button>
      </form>
    </Sheet>
  );
}

function CategorySheet({ kind, category, close }) {
  const { run } = useVault();
  const [name, setName] = useState(category?.name ?? '');
  const [fixed, setFixed] = useState(category?.fixed ?? false);
  const [goal, setGoal] = useState(category?.goal ?? 0);
  const extra = kind === 'expense' ? { fixed } : kind === 'saving' ? { goal } : {};
  const { submit, error } = useSubmit(() => {
    run((value) => commands.saveCategory(value, kind, { id: category?.id, name, ...extra }), 'Enregistré');
    close();
  });
  return (
    <Sheet title={category ? 'Modifier la catégorie' : 'Nouvelle catégorie'} onClose={close}>
      <form onSubmit={submit} noValidate>
        <Field label="Nom" maxLength={30} autoFocus value={name} onChange={(event) => setName(event.target.value)} />
        {kind === 'expense' && (
          <Checkbox checked={fixed} onChange={setFixed}>
            Dépense à date fixe, comme un loyer
            <small>Elle compte quand vous la notez « à payer plus tard », pas dans vos dépenses de tous les jours.</small>
          </Checkbox>
        )}
        {kind === 'saving' && <MoneyField label="Objectif, si vous en avez un" value={goal} onChange={setGoal} />}
        <FormError>{error}</FormError>
        <button className="button">Enregistrer</button>
      </form>
    </Sheet>
  );
}

function OperationDetailSheet({ operation, open, close }) {
  const { run } = useVault();
  const editable = ['income', 'expense'].includes(operation.type);
  const linked = ['borrowed', 'lent'].includes(operation.type);
  const { submit, error } = useSubmit(() => {
    run((value) => commands.deleteOperation(value, operation.id), 'Opération supprimée');
    close();
  });
  return (
    <Sheet title={OPERATION_TYPES[operation.type].label} onClose={close}>
      <form onSubmit={submit}>
        <p className="figure">{formatMoney(costOf(operation))}</p>
        <p className="muted">
          {formatDate(operation.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          {operation.note && ` · ${operation.note}`}
        </p>
        <FormError>{error}</FormError>
        {editable && (
          <button type="button" className="button" onClick={() => open({ name: 'operation', type: operation.type, operation })}>
            Modifier
          </button>
        )}
        {linked ? <p>Cette opération est liée à une dette. Gérez-la depuis Dettes.</p> : <button className="button danger">Supprimer</button>}
      </form>
    </Sheet>
  );
}

const SHEETS = {
  add: AddSheet,
  operation: OperationSheet,
  split: SplitSheet,
  debt: DebtSheet,
  repay: RepaySheet,
  debtDetail: DebtDetailSheet,
  savings: SavingsSheet,
  category: CategorySheet,
  operationDetail: OperationDetailSheet,
};

export function ActiveSheet({ sheet, ...props }) {
  if (!sheet) return null;
  const { name, ...params } = sheet;
  const Component = SHEETS[name];
  return <Component key={name} {...params} {...props} />;
}
