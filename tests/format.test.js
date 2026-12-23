import { expect, it } from 'vitest';
import { formatDate, formatDue, formatMoney } from '../src/domain/format.js';

it('écrit les montants et les dates en français', () => {
  expect(formatMoney(-1234567)).toBe('−1\u00a0234\u00a0567\u00a0F');
  expect(formatDate('2027-02-01')).toBe('1er février');
  expect(formatDate('2027-02-11')).toBe('11 février');
  expect(formatDate('2027-02-01', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })).toBe('lundi 1er février 2027');
  expect(formatDue('2026-12-22', '2026-12-23')).toBe('En retard de 1\u00a0jour');
});
