import { describe, expect, it } from 'vitest';
import * as cmd from '../src/domain/commands.js';
import { addMonths, addDays } from '../src/domain/dates.js';
import {
  available, balance, dailyAllowance, dailySpending, daysCovered, dueItems, monthTotals,
  paymentsByDate, remainingOn, savedIn, suggestSplit,
} from '../src/domain/ledger.js';
import { createData } from '../src/domain/model.js';

const today = '2026-12-23';
const start = (openingBalance = 100_000, dailyEstimate = 2_000) =>
  createData({ today, openingBalance, dailyEstimate });
const record = (data, fields) =>
  cmd.recordOperation(
    data,
    { type: 'expense', categoryId: 'food', amount: 1_000, date: today, status: 'done', ...fields },
    today,
  );
const debt = (data, fields) =>
  cmd.addDebt(
    data,
    { direction: 'owe', person: 'Rose', categoryId: 'family', amount: 30_000, dueDate: '2026-12-30', movesMoney: true, ...fields },
    today,
  );

describe('solde', () => {
  it('suit la formule du cahier des charges', () => {
    let data = record(start(), { type: 'income', categoryId: 'sales', amount: 40_000 });
    data = record(data, { amount: 10_000, fee: 200 });
    data = debt(data, {});
    data = debt(data, { direction: 'owed', person: 'Junior', amount: 25_000 });
    data = cmd.repayDebt(data, data.debts[0].id, 5_000, today);
    data = cmd.repayDebt(data, data.debts[1].id, 10_000, today);
    expect(balance(data)).toBe(100_000 + 40_000 - 10_200 + 30_000 - 25_000 - 5_000 + 10_000);
    expect(remainingOn(data, data.debts[0])).toBe(25_000);
    expect(remainingOn(data, data.debts[1])).toBe(15_000);
  });

  it('ignore les opérations prévues', () => {
    const data = record(start(), { status: 'planned', date: '2027-01-05', amount: 35_000 });
    expect(balance(data)).toBe(100_000);
  });

  it('ne compte pas les dettes comme revenus ou dépenses', () => {
    let data = debt(start(), {});
    data = cmd.repayDebt(data, data.debts[0].id, 30_000, today);
    expect(monthTotals(data, 'income', '2026-12').total).toBe(0);
    expect(monthTotals(data, 'expense', '2026-12').total).toBe(0);
  });

  it('ne change pas pour une dette sans mouvement d’argent', () => {
    expect(balance(debt(start(), { movesMoney: false }))).toBe(100_000);
  });
});

describe('épargne', () => {
  it('sépare le disponible sans toucher au solde ni au budget', () => {
    let data = cmd.moveSavings(start(), 'saved', 'reserve', 30_000, today);
    data = cmd.moveSavings(data, 'withdrawn', 'reserve', 10_000, today);
    expect([balance(data), savedIn(data), available(data)]).toEqual([100_000, 20_000, 80_000]);
    expect(monthTotals(data, 'expense', '2026-12').total).toBe(0);
    expect(monthTotals(data, 'income', '2026-12').total).toBe(0);
  });

  it('refuse un versement ou un retrait trop grand', () => {
    expect(() => cmd.moveSavings(start(), 'saved', 'reserve', 100_001, today)).toThrow(cmd.RuleError);
    expect(() => cmd.moveSavings(start(), 'withdrawn', 'reserve', 1, today)).toThrow(cmd.RuleError);
  });

  it('refuse de supprimer un versement déjà repris', () => {
    let data = cmd.moveSavings(start(), 'saved', 'reserve', 5_000, today);
    const { id } = data.operations.at(-1);
    data = cmd.moveSavings(data, 'withdrawn', 'reserve', 5_000, today);
    expect(() => cmd.deleteOperation(data, id)).toThrow(cmd.RuleError);
  });
});

describe('dettes', () => {
  it('refuse un remboursement supérieur au reste', () => {
    const data = debt(start(), {});
    expect(() => cmd.repayDebt(data, data.debts[0].id, 30_001, today)).toThrow(cmd.RuleError);
  });

  it('supprime la dette avec ses opérations', () => {
    let data = debt(start(), {});
    data = cmd.repayDebt(data, data.debts[0].id, 5_000, today);
    expect(balance(cmd.deleteDebt(data, data.debts[0].id))).toBe(100_000);
  });
});

describe('jours que l’on peut tenir', () => {
  it('divise le disponible par la dépense quotidienne', () => {
    expect(daysCovered(start(), today)).toBe(50);
  });

  it('retire les échéances, mais pas l’argent attendu', () => {
    let data = record(start(), { status: 'planned', date: '2026-12-28', amount: 40_000, categoryId: 'rent' });
    data = record(data, { type: 'income', categoryId: 'sales', status: 'planned', date: '2026-12-24', amount: 500_000 });
    expect(daysCovered(data, today)).toBe(30);
  });

  it('s’arrête la veille d’une échéance impossible à payer', () => {
    const data = record(start(20_000), { status: 'planned', date: '2026-12-28', amount: 30_000, categoryId: 'rent' });
    expect(daysCovered(data, today)).toBe(4);
  });

  it('compte un retard dès aujourd’hui', () => {
    expect(daysCovered(debt(start(10_000), { dueDate: '2026-12-01', movesMoney: false }), today)).toBe(0);
  });

  it('répète les échéances mensuelles', () => {
    const data = record(start(1_000_000, 0), { status: 'planned', monthly: true, date: '2027-01-31', amount: 10_000, categoryId: 'rent' });
    expect([...paymentsByDate(data, today, 100).keys()]).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });
});

describe('budget par jour', () => {
  it('réserve les échéances de la période', () => {
    const data = record(start(), { status: 'planned', date: '2026-12-28', amount: 40_000, categoryId: 'rent' });
    expect(dailyAllowance(data, today, 30)).toBe(2_000);
  });

  it('permet vraiment de tenir quand une grosse échéance est proche', () => {
    const data = record(start(), { status: 'planned', date: '2026-12-25', amount: 99_000, categoryId: 'rent' });
    expect(dailyAllowance(data, today, 30)).toBe(0);
  });
});

describe('dépense habituelle', () => {
  it('utilise l’estimation au premier mois', () => {
    expect(dailySpending(record(start(), {}), today)).toEqual({ amount: 2_000, source: 'estimate' });
  });

  it('utilise ensuite les mois complets, sans les dépenses fixes', () => {
    let data = createData({ today: '2026-10-15', openingBalance: 500_000, dailyEstimate: 2_000 });
    data = record(data, { date: '2026-11-10', amount: 90_000 });
    data = record(data, { date: '2026-11-05', amount: 35_000, categoryId: 'rent' });
    expect(dailySpending(data, today)).toEqual({ amount: 3_000, source: 'history' });
  });
});

describe('échéances', () => {
  it('prépare le mois suivant quand une échéance mensuelle est réglée', () => {
    let data = record(start(), { status: 'planned', monthly: true, date: '2026-12-31', amount: 35_000, categoryId: 'rent' });
    data = cmd.settleOperation(data, dueItems(data)[0].id, today);
    expect(balance(data)).toBe(65_000);
    expect(dueItems(data)).toMatchObject([{ date: '2027-01-31', monthly: true }]);
    expect(new Set(data.operations.map((item) => item.id)).size).toBe(3);
  });

  it('garde le jour d’origine après un mois court', () => {
    expect(addMonths('2027-02-28', 1, 31)).toBe('2027-03-31');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

it('propose une répartition qui ne dépasse pas l’entrée', () => {
  const split = suggestSplit(debt(start(), { amount: 2_000 }), 40_000);
  expect(split).toEqual({ essentials: 20_000, debts: 2_000, reserve: 4_000 });
});

it('garde l’historique d’une catégorie masquée', () => {
  const data = cmd.toggleCategory(record(start(), { amount: 7_000 }), 'expense', 'food');
  expect(monthTotals(data, 'expense', '2026-12').byCategory[0]).toMatchObject({ name: 'Alimentation', total: 7_000 });
});
