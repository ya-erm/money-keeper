import { describe, expect, it } from 'vitest';
import { maturityDate, normalizeAccountProduct, wholeMonths } from './accountProduct';

it('maps preview types without assigning a type to older accounts', () => {
  expect(normalizeAccountProduct({ type: 'current' })).toEqual({ type: 'bank' });
  expect(normalizeAccountProduct({ type: 'card' })).toEqual({ type: 'bank' });
  expect(normalizeAccountProduct({ type: 'electronic_wallet' })).toEqual({ type: 'other' });
  expect(normalizeAccountProduct(undefined)).toBeUndefined();
});

describe('deposit terms', () => {
  it.each([
    ['2024-01-31', 1, '2024-02-29'],
    ['2024-02-29', 12, '2025-02-28'],
    ['2026-01-31', 1, '2026-02-28'],
    ['2026-12-31', 2, '2027-02-28'],
    ['2026-03-29', 6, '2026-09-29'],
  ] as const)('adds calendar months to %s without overflowing the destination month', (start, months, end) => {
    expect(maturityDate(start, months)).toBe(end);
    expect(wholeMonths(start, end)).toBe(months);
  });

  it('does not infer a monthly term for an exact date or an incomplete period', () => {
    expect(wholeMonths('2026-01-31', '2026-03-01')).toBeUndefined();
    expect(wholeMonths('2026-01-31', '2026-01-31')).toBeUndefined();
    expect(wholeMonths('', '2026-01-31')).toBeUndefined();
    expect(maturityDate('', 1)).toBe('');
    expect(maturityDate('2026-01-01', 1.5)).toBe('');
  });
});
