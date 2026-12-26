import { describe, expect, it } from 'vitest';
import { estimateInterest, maturityDate, normalizeAccountProduct, wholeMonths } from './accountProduct';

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

describe('simple interest estimates', () => {
  const deposit = { type: 'deposit', annualRate: 12, autoRenew: true } as const;

  it('uses the current balance for one term, even if renewal is enabled', () => {
    expect(estimateInterest({ ...deposit, termMonths: 6 }, 10000)).toMatchObject({ interest: 600, total: 10600 });
    expect(estimateInterest({ ...deposit, openedOn: '2024-01-31', maturesOn: '2024-02-29' }, 10000)).toMatchObject({
      interest: 100,
      total: 10100,
    });
  });

  it('shows comparable monthly and annual interest regardless of the deposit term', () => {
    for (const termMonths of [6, 12, 18]) {
      expect(estimateInterest({ ...deposit, termMonths }, 120000)).toMatchObject({
        monthly: 1200,
        annual: 14400,
        interest: 1200 * termMonths,
      });
    }
  });

  it('counts exact calendar days for an irregular term, overriding a stale month count', () => {
    const product = { ...deposit, openedOn: '2024-02-28', maturesOn: '2024-03-01', termMonths: 1 };
    expect(estimateInterest(product, 36500)).toMatchObject({
      days: 2,
      interest: 24,
      total: 36524,
      monthly: 365,
      annual: 4380,
    });
  });

  it('does not invent a deposit term or forecast invalid dates and missing rates', () => {
    expect(estimateInterest({ ...deposit, maturesOn: '2027-01-01' }, 500)).toEqual({ type: 'missingTerm' });
    expect(estimateInterest({ ...deposit, openedOn: '2024-02-30', maturesOn: '2024-05-01' }, 500)).toBeUndefined();
    expect(estimateInterest({ ...deposit, openedOn: '2024-05-01', maturesOn: '2024-01-01' }, 500)).toBeUndefined();
    expect(estimateInterest({ type: 'savings' }, 1000)).toBeUndefined();
    expect(estimateInterest({ type: 'bank' }, 1000)).toBeUndefined();
    expect(estimateInterest({ ...deposit, annualRate: -1 }, 1000)).toBeUndefined();
  });

  it('estimates annual and average monthly interest, including a zero rate and no positive funds', () => {
    expect(estimateInterest({ type: 'savings', annualRate: 7.5 }, 12000)).toMatchObject({ monthly: 75, annual: 900 });
    expect(estimateInterest({ type: 'savings', annualRate: 0 }, 12000)).toMatchObject({ monthly: 0, annual: 0 });
    expect(estimateInterest({ type: 'savings', annualRate: 5 }, -500)).toMatchObject({ monthly: 0, annual: 0 });
  });
});
