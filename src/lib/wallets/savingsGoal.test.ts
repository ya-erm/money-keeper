import { describe, expect, it } from 'vitest';
import type { CurrencyRate, WalletSavingsGoal } from '../data/interfaces';
import { createEmptySnapshot, reduceJournal } from '../data/snapshot';
import { isValidSavingsGoal, savingsConversionRate, savingsGoalProgress } from './savingsGoal';

const goal: WalletSavingsGoal = { amount: 1000, currency: 'EUR', targetDate: '2027-07-01' };
const rates: CurrencyRate[] = [{ id: 'eur-rsd', cur1: 'EUR', cur2: 'RSD', rate: 120 }];

describe('wallet savings goals', () => {
  it('converts all current balances using saved direct, reverse and cross rates', () => {
    const balances = [
      { currency: 'RSD', amount: 60000 },
      { currency: 'EUR', amount: 100 },
    ];
    expect(savingsGoalProgress(goal, balances, rates)).toMatchObject({
      saved: 600,
      remaining: 400,
      percent: 60,
      reached: false,
      missingCurrencies: [],
    });
    expect(savingsConversionRate(rates, 'EUR', 'RSD')).toBe(120);
    expect(savingsConversionRate(rates, 'RSD', 'EUR')).toBe(1 / 120);
    const cross = [
      { id: 'a', cur1: 'USD', cur2: 'RSD', rate: 100 },
      { id: 'b', cur1: 'USD', cur2: 'EUR', rate: 0.8 },
    ];
    expect(savingsConversionRate(cross, 'RSD', 'EUR')).toBeCloseTo(0.008);
    expect(savingsGoalProgress(goal, [{ currency: 'RSD', amount: 125000 }], cross)?.saved).toBe(1000);
  });

  it('recomputes progress after saving, spending and rate changes, and caps only the bar', () => {
    expect(savingsGoalProgress(goal, [{ currency: 'EUR', amount: 1250 }], [])).toMatchObject({
      saved: 1250,
      remaining: 0,
      percent: 100,
      reached: true,
    });
    expect(savingsGoalProgress(goal, [{ currency: 'EUR', amount: 900 }], [])).toMatchObject({
      saved: 900,
      remaining: 100,
      percent: 90,
      reached: false,
    });
    expect(savingsGoalProgress(goal, [{ currency: 'EUR', amount: -50 }], [])).toMatchObject({
      saved: -50,
      remaining: 1050,
      percent: 0,
      reached: false,
    });
    expect(savingsGoalProgress(goal, [{ currency: 'RSD', amount: 60000 }], rates)?.percent).toBe(50);
    expect(savingsGoalProgress(goal, [{ currency: 'RSD', amount: 60000 }], [{ ...rates[0], rate: 100 }])?.percent).toBe(
      60,
    );
    expect(savingsGoalProgress(goal, [{ currency: 'EUR', amount: 999.99 }], [])?.percent).toBe(99);
    expect(savingsGoalProgress(goal, [{ currency: 'EUR', amount: 290 }], [])?.percent).toBe(29);
  });

  it('does not show a misleading percentage when a nonzero balance has no saved conversion path', () => {
    expect(
      savingsGoalProgress(
        goal,
        [
          { currency: 'RSD', amount: 1000 },
          { currency: 'EUR', amount: 1500 },
        ],
        [],
      ),
    ).toMatchObject({ percent: null, reached: false, missingCurrencies: ['RSD'] });
    expect(
      savingsGoalProgress(
        goal,
        [
          { currency: 'RSD', amount: 0 },
          { currency: 'EUR', amount: 500 },
        ],
        [],
      )?.percent,
    ).toBe(50);
    for (const rate of [0, -1, NaN, Infinity])
      expect(savingsConversionRate([{ ...rates[0], rate }], 'RSD', 'EUR')).toBeNull();
    expect(savingsConversionRate([{ ...rates[0], deleted: true }], 'RSD', 'EUR')).toBeNull();
    expect(savingsConversionRate(rates, 'GBP', 'EUR')).toBeNull();
  });

  it('validates positive monetary targets and actual calendar dates without rejecting elapsed deadlines', () => {
    expect(isValidSavingsGoal(goal)).toBe(true);
    expect(isValidSavingsGoal({ amount: 1000, currency: 'EUR' })).toBe(true);
    for (const amount of [0, -1, Infinity, NaN, 1.001]) expect(isValidSavingsGoal({ ...goal, amount })).toBe(false);
    expect(isValidSavingsGoal({ ...goal, currency: 'KWD', amount: 1.001 })).toBe(true);
    for (const targetDate of ['', '2026-02-29', '2027-13-01', '2027-02-30', '2027-07-01T12:00:00Z'])
      expect(isValidSavingsGoal({ ...goal, targetDate })).toBe(false);
    expect(isValidSavingsGoal({ ...goal, targetDate: '2028-02-29' })).toBe(true);
    expect(isValidSavingsGoal({ ...goal, targetDate: '2020-01-01' })).toBe(true);
    expect(savingsGoalProgress({ ...goal, amount: 0 }, [], [])).toBeNull();
  });

  it('rounds the combined converted amount in the goal currency and supports three-decimal currencies', () => {
    expect(savingsGoalProgress({ ...goal, amount: 1 }, [{ currency: 'RSD', amount: 1 }], rates)?.saved).toBe(0.01);
    expect(
      savingsGoalProgress(
        { amount: 1, currency: 'KWD', targetDate: goal.targetDate },
        [{ currency: 'KWD', amount: 0.999 }],
        [],
      ),
    ).toMatchObject({ saved: 0.999, remaining: 0.001, percent: 99, reached: false });
  });

  it('preserves goals in snapshots and journal updates and removes them without changing operations or transfers', () => {
    const snapshot = { ...createEmptySnapshot(), virtualWallets: [{ id: 'holiday', name: 'Holiday', goal }] };
    const original = JSON.parse(JSON.stringify(snapshot));
    expect(reduceJournal([{ order: 1, data: { snapshot: original } }]).virtualWallets?.[0].goal).toEqual(goal);
    const changed = { ...original.virtualWallets[0], goal: { ...goal, amount: 1500 } };
    const updates = [
      { order: 1, data: { snapshot: original } },
      { order: 2, data: { virtualWallet: changed } },
    ];
    const updated = reduceJournal(updates);
    expect(updated.virtualWallets?.[0].goal?.amount).toBe(1500);
    const removed = reduceJournal([
      ...updates,
      { order: 3, data: { virtualWallet: { id: 'holiday', name: 'Holiday' } } },
    ]);
    expect(removed.virtualWallets?.[0]).not.toHaveProperty('goal');
    expect(removed.operations).toEqual(original.operations);
    expect(removed.walletTransfers).toEqual(original.walletTransfers);
  });
});
