// Calculs purs : rien n'est stocké, tout est déduit des opérations.
import { addDays, addMonths, addMonthsToMonth, daysInMonth, monthOf } from './dates.js';
import { OPERATION_TYPES } from './model.js';

export const HORIZON_DAYS = 365;

const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);

export const costOf = (operation) => operation.amount + (operation.fee || 0);

const effectOf = (operation) =>
  operation.status === 'done' ? OPERATION_TYPES[operation.type].sign * costOf(operation) : 0;

export const balance = (data) => sum(data.operations, effectOf);

export const savedIn = (data, categoryId) =>
  sum(data.operations, (operation) => {
    if (operation.status !== 'done') return 0;
    if (categoryId && operation.categoryId !== categoryId) return 0;
    if (operation.type === 'saved') return operation.amount;
    if (operation.type === 'withdrawn') return -operation.amount;
    return 0;
  });

export const available = (data) => balance(data) - savedIn(data);

export const paidOn = (data, debt) =>
  sum(
    data.operations.filter(
      (operation) =>
        operation.debtId === debt.id && ['debtPaid', 'debtCollected'].includes(operation.type),
    ),
    (operation) => operation.amount,
  );

export const remainingOn = (data, debt) => debt.amount - paidOn(data, debt);

export const findCategory = (data, kind, id) =>
  data.categories[kind].find((category) => category.id === id);

const isEverydayExpense = (data, operation) =>
  operation.type === 'expense' &&
  operation.status === 'done' &&
  !findCategory(data, 'expense', operation.categoryId)?.fixed;

// Dépense habituelle par jour : moyenne des trois derniers mois complets,
// ou estimation de l'utilisateur tant qu'aucun mois complet n'existe.
export function dailySpending(data, today) {
  const months = [-1, -2, -3]
    .map((offset) => addMonthsToMonth(monthOf(today), offset))
    .filter((month) => month > monthOf(data.settings.createdOn));
  const operations = data.operations.filter(
    (operation) => isEverydayExpense(data, operation) && months.includes(monthOf(operation.date)),
  );
  if (!operations.length) return { amount: data.settings.dailyEstimate, source: 'estimate' };
  return {
    amount: Math.round(sum(operations, costOf) / sum(months, daysInMonth)),
    source: 'history',
  };
}

// Échéances ouvertes, une ligne chacune, de la plus proche à la plus lointaine.
export function dueItems(data) {
  const planned = data.operations
    .filter((operation) => operation.status === 'planned')
    .map((operation) => ({
      kind: 'operation',
      id: operation.id,
      outgoing: operation.type === 'expense',
      amount: costOf(operation),
      date: operation.date,
      monthly: operation.monthly,
      anchorDay: operation.anchorDay,
      label: operation.note || findCategory(data, operation.type, operation.categoryId)?.name || '',
    }));
  const debts = data.debts
    .filter((debt) => remainingOn(data, debt) > 0)
    .map((debt) => ({
      kind: 'debt',
      id: debt.id,
      outgoing: debt.direction === 'owe',
      amount: remainingOn(data, debt),
      date: debt.dueDate,
      monthly: false,
      label: debt.direction === 'owe' ? `Rembourser ${debt.person}` : `${debt.person} vous doit`,
    }));
  return [...planned, ...debts].sort((a, b) => a.date.localeCompare(b.date));
}

// Montants à payer par date, répétitions mensuelles comprises.
// Un retard compte aujourd'hui.
export function paymentsByDate(data, today, days = HORIZON_DAYS) {
  const end = addDays(today, days);
  const payments = new Map();
  const add = (date, amount) => {
    if (date > end) return;
    const key = date < today ? today : date;
    payments.set(key, (payments.get(key) || 0) + amount);
  };
  for (const item of dueItems(data)) {
    if (!item.outgoing) continue;
    add(item.date, item.amount);
    if (!item.monthly) continue;
    for (let count = 1; ; count += 1) {
      const date = addMonths(item.date, count, item.anchorDay);
      if (date > end) break;
      add(date, item.amount);
    }
  }
  return payments;
}

// Nombre de jours couverts sans aucune nouvelle rentrée d'argent.
export function daysCovered(data, today) {
  const payments = paymentsByDate(data, today);
  const daily = dailySpending(data, today).amount;
  let left = available(data) - (payments.get(today) || 0);
  if (left < 0) return 0;
  for (let day = 1; day <= HORIZON_DAYS; day += 1) {
    left -= daily + (payments.get(addDays(today, day)) || 0);
    if (left < 0) return day - 1;
  }
  return HORIZON_DAYS;
}

// Somme à ne pas dépasser chaque jour pour tenir `days` jours, échéances payées.
// Chaque étape est vérifiée : une grosse échéance proche peut limiter le début.
export function dailyAllowance(data, today, days) {
  const payments = paymentsByDate(data, today, days);
  let left = available(data) - (payments.get(today) || 0);
  let allowance = left;
  for (let day = 1; day <= days; day += 1) {
    left -= payments.get(addDays(today, day)) || 0;
    allowance = Math.min(allowance, left / day);
  }
  return Math.max(0, Math.floor(allowance / 50) * 50);
}

export function monthTotals(data, type, month) {
  const operations = data.operations.filter(
    (operation) =>
      operation.type === type && operation.status === 'done' && monthOf(operation.date) === month,
  );
  const byCategory = data.categories[type]
    .map((category) => ({
      ...category,
      total: sum(
        operations.filter((operation) => operation.categoryId === category.id),
        costOf,
      ),
    }))
    .filter((category) => category.total > 0)
    .sort((a, b) => b.total - a.total);
  return { total: sum(operations, costOf), byCategory };
}

// Répartition proposée à chaque entrée : charges, dettes, réserve, puis le reste.
export function suggestSplit(data, amount) {
  const step = amount >= 20_000 ? 500 : 100;
  const share = (ratio) => Math.round((amount * ratio) / step) * step;
  const owed = sum(
    data.debts.filter((debt) => debt.direction === 'owe'),
    (debt) => remainingOn(data, debt),
  );
  return { essentials: share(0.5), debts: Math.min(share(0.15), owed), reserve: share(0.1) };
}
