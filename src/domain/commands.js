// Chaque commande reçoit les données et renvoie une nouvelle version.
// Une règle non respectée lève une RuleError dont le message s'affiche tel quel.
import { addMonths } from './dates.js';
import { formatMoney } from './format.js';
import { available, remainingOn, savedIn } from './ledger.js';

export class RuleError extends Error {}

const requireAmount = (amount) => {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new RuleError('Indiquez un montant.');
};
const requireDate = (date) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new RuleError('Indiquez une date.');
};

const newOperation = (fields) => ({
  id: crypto.randomUUID(),
  fee: 0,
  categoryId: null,
  debtId: null,
  note: '',
  status: 'done',
  monthly: false,
  ...fields,
});

const append = (data, ...operations) => ({
  ...data,
  operations: [...data.operations, ...operations.map(newOperation)],
});

const replaceIn = (items, id, change) =>
  items.map((item) => (item.id === id ? { ...item, ...change } : item));

// Entrée ou dépense, nouvelle ou modifiée.
export function recordOperation(data, fields, today) {
  requireAmount(fields.amount);
  requireDate(fields.date);
  if (fields.status === 'done' && fields.date > today) {
    throw new RuleError('Cette date est à venir. Choisissez une opération prévue.');
  }
  const planned = fields.status === 'planned';
  const operation = {
    ...fields,
    fee: fields.type === 'expense' ? fields.fee || 0 : 0,
    note: (fields.note || '').trim(),
    monthly: planned && Boolean(fields.monthly),
    anchorDay: planned && fields.monthly ? Number(fields.date.slice(8)) : undefined,
  };
  if (!fields.id) return append(data, operation);
  return { ...data, operations: replaceIn(data.operations, fields.id, operation) };
}

// Une échéance mensuelle réglée prépare celle du mois suivant.
export function settleOperation(data, id, today) {
  const planned = data.operations.find((operation) => operation.id === id);
  const settled = {
    ...data,
    operations: replaceIn(data.operations, id, { status: 'done', date: today, monthly: false }),
  };
  if (!planned.monthly) return settled;
  const { id: _, ...next } = planned;
  return append(settled, { ...next, date: addMonths(planned.date, 1, planned.anchorDay) });
}

export function deleteOperation(data, id) {
  const operation = data.operations.find((item) => item.id === id);
  const next = { ...data, operations: data.operations.filter((item) => item.id !== id) };
  if (operation.type === 'saved' && savedIn(next, operation.categoryId) < 0) {
    throw new RuleError('Une partie de cet argent a déjà été reprise. Supprimez d’abord le retrait.');
  }
  return next;
}

// `movesMoney` est faux pour une ancienne dette ou un achat à crédit : le solde ne change pas.
export function addDebt(data, { direction, person, categoryId, amount, dueDate, movesMoney }, today) {
  requireAmount(amount);
  if (!person.trim()) throw new RuleError('Indiquez avec qui.');
  requireDate(dueDate);
  const debt = {
    id: crypto.randomUUID(),
    direction,
    person: person.trim(),
    categoryId,
    amount,
    dueDate,
    createdOn: today,
  };
  const next = { ...data, debts: [...data.debts, debt] };
  if (!movesMoney) return next;
  const type = direction === 'owe' ? 'borrowed' : 'lent';
  return append(next, { type, amount, date: today, debtId: debt.id });
}

export function repayDebt(data, id, amount, today) {
  requireAmount(amount);
  const debt = data.debts.find((item) => item.id === id);
  const remaining = remainingOn(data, debt);
  if (amount > remaining) throw new RuleError(`Il ne reste que ${formatMoney(remaining)}.`);
  const type = debt.direction === 'owe' ? 'debtPaid' : 'debtCollected';
  return append(data, { type, amount, date: today, debtId: id });
}

export function changeDueDate(data, id, dueDate) {
  requireDate(dueDate);
  return { ...data, debts: replaceIn(data.debts, id, { dueDate }) };
}

export const deleteDebt = (data, id) => ({
  ...data,
  debts: data.debts.filter((debt) => debt.id !== id),
  operations: data.operations.filter((operation) => operation.debtId !== id),
});

export function moveSavings(data, type, categoryId, amount, today) {
  requireAmount(amount);
  const limit = type === 'saved' ? available(data) : savedIn(data, categoryId);
  if (amount > limit) {
    throw new RuleError(`Vous n’avez que ${formatMoney(Math.max(0, limit))} ici.`);
  }
  return append(data, { type, amount, categoryId, date: today });
}

export function saveCategory(data, kind, { id, name, ...extra }) {
  const trimmed = name.trim();
  if (!trimmed) throw new RuleError('Donnez un nom à la catégorie.');
  const list = data.categories[kind];
  const taken = list.some(
    (item) => item.id !== id && item.name.toLowerCase() === trimmed.toLowerCase(),
  );
  if (taken) throw new RuleError('Ce nom existe déjà.');
  const next = id
    ? replaceIn(list, id, { name: trimmed, ...extra })
    : [...list, { id: crypto.randomUUID(), hidden: false, name: trimmed, ...extra }];
  return { ...data, categories: { ...data.categories, [kind]: next } };
}

export function toggleCategory(data, kind, id) {
  const list = data.categories[kind];
  const target = list.find((item) => item.id === id);
  if (!target.hidden && list.filter((item) => !item.hidden).length === 1) {
    throw new RuleError('Gardez au moins une catégorie visible.');
  }
  return {
    ...data,
    categories: { ...data.categories, [kind]: replaceIn(list, id, { hidden: !target.hidden }) },
  };
}

export const updateSettings = (data, change) => ({
  ...data,
  settings: { ...data.settings, ...change },
});
