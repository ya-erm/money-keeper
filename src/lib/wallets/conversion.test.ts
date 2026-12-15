import { describe, expect, it } from 'vitest';
import type { WalletTransfer } from '../data/interfaces';
import { reduceJournal } from '../data/snapshot';
import {
  walletEntries,
  walletBalance,
  walletDayExpenses,
  walletContributions,
  validateWalletTransfer,
  walletCurrencies,
} from './calculations';
import { unallocatedBreakdown } from './unallocated';
import { suggestConversion, convertedAmount } from './conversion';

const wallet = { id: 'w', name: 'Budget' };
const wallets = [wallet, { id: 'b', name: 'Other' }];
const date = '2026-01-01T10:00:00Z';
const now = new Date('2026-01-02');
const conversion = {
  id: 'exchange',
  date,
  amount: 10.28,
  currency: 'EUR',
  conversion: { walletId: wallet.id, currency: 'RSD', amount: 1234 },
};
const rates = [{ id: 'rate', cur1: 'EUR', cur2: 'RSD', rate: 120 }];
const balances = [
  { currency: 'EUR', amount: 500 },
  { currency: 'RSD', amount: -1234 },
];

describe('wallet conversions', () => {
  it('suggests the exact deficit, rounds the debit and never invents missing rates', () => {
    expect(suggestConversion('w', balances, 'RSD', rates, false)).toMatchObject({
      currency: 'EUR',
      amount: 10.28,
      targetCurrency: 'RSD',
      targetAmount: 1234,
    });
    expect(suggestConversion('w', balances, 'EUR', [], false)).toMatchObject({ amount: undefined, targetAmount: 1234 });
    expect(suggestConversion('w', balances, 'EUR', rates, true)).toMatchObject({
      amount: undefined,
      targetAmount: undefined,
    });
    expect(convertedAmount(1, 1.23456, 'KWD')).toBe(1.235);
    expect(convertedAmount(1, 123.67, 'JPY')).toBe(124);
  });
  it('preserves both sides of legacy conversions with no account information', () => {
    const entries = walletEntries(wallet, [], [], [], [conversion], now);
    expect(entries).toHaveLength(1);
    expect(walletBalance(entries, 'EUR')).toBe(-10.28);
    expect(walletBalance(entries, 'RSD')).toBe(1234);
    expect(walletEntries(wallets[1], [], [], [], [conversion], now)).toEqual([]);
    expect(walletDayExpenses(entries, [])).toEqual([]);
    expect(walletContributions(wallet, [conversion], 'EUR', now)).toEqual([]);
    expect(walletCurrencies([], [conversion])).toEqual(['EUR', 'RSD']);
    const breakdown = (transfers: WalletTransfer[]) =>
      unallocatedBreakdown({ wallets, operations: [], accounts: [], categories: [], transfers, now });
    expect(breakdown([conversion])).toEqual(
      breakdown([
        { id: 'out', date, fromWalletId: wallet.id, currency: 'EUR', amount: 10.28 },
        { id: 'in', date, toWalletId: wallet.id, currency: 'RSD', amount: 1234 },
      ]),
    );
    expect(breakdown([conversion]).map((row) => row.unattributed)).toEqual([10.28, -1234]);
  });
  it('requires both matching accounts on save and reconciles each side against its own account', () => {
    const accounts = [
      { id: 'eur', name: 'Euro', currency: 'EUR' },
      { id: 'other', name: 'Cash', currency: 'EUR' },
      { id: 'rsd', name: 'Dinar', currency: 'RSD' },
    ];
    const linked = {
      ...conversion,
      conversion: { ...conversion.conversion, sourceAccountId: 'eur', targetAccountId: 'rsd' },
    };
    expect(validateWalletTransfer(linked, wallets, accounts)).toBe(true);
    for (const patch of [
      { sourceAccountId: undefined },
      { targetAccountId: undefined },
      { sourceAccountId: 'rsd' },
      { targetAccountId: 'other' },
      { targetAccountId: 'missing' },
    ]) {
      expect(
        validateWalletTransfer({ ...linked, conversion: { ...linked.conversion, ...patch } }, wallets, accounts),
      ).toBe(false);
    }
    const breakdown = (transfers: WalletTransfer[]) =>
      unallocatedBreakdown({ wallets, operations: [], accounts, categories: [], transfers, now });
    const [eur, rsd] = breakdown([linked]);
    expect(eur.accounts.map((row) => row.amount)).toEqual([10.28, 0]);
    expect(rsd.accounts[0].amount).toBe(-1234);
    expect([eur.unattributed, rsd.unattributed]).toEqual([0, 0]);
    expect(breakdown([{ ...linked, deleted: true }])).toEqual(breakdown([]));
    expect(breakdown([{ ...linked, amount: -1 }])).toEqual(breakdown([]));
    expect(breakdown([{ ...linked, date: '2027-01-01' }])).toEqual(breakdown([]));
  });
  it('rejects invalid conversions as a whole and ignores deleted or future entries', () => {
    expect(validateWalletTransfer(conversion, wallets)).toBe(false);
    for (const patch of [
      { amount: 0 },
      { fromWalletId: 'w' },
      { toWalletId: 'b' },
      { unallocatedAccountId: 'bank' },
      { contributorParticipantId: 'a' },
      ...[{ currency: 'eur' }, { amount: -1 }, { amount: 1.234 }, { amount: Infinity }, { walletId: 'unknown' }].map(
        (change) => ({ conversion: { ...conversion.conversion, ...change } }),
      ),
    ]) {
      const transfer = { ...conversion, ...patch };
      expect(validateWalletTransfer(transfer, wallets)).toBe(false);
      expect(walletEntries(wallet, [], [], [], [transfer], now)).toEqual([]);
    }
    expect(
      walletEntries(
        wallet,
        [],
        [],
        [],
        [
          { ...conversion, deleted: true },
          { ...conversion, date: '2027-01-01' },
        ],
        now,
      ),
    ).toEqual([]);
  });
  it('keeps both amounts together through journal replay and type changes', () => {
    const first = reduceJournal([{ order: 1, data: { walletTransfer: conversion } }]);
    expect(first.operations).toEqual([]);
    expect(first.walletTransfers).toEqual([conversion]);
    const replacement = { id: conversion.id, fromWalletId: 'w', toWalletId: 'b', date, currency: 'EUR', amount: 20 };
    const updated = reduceJournal([
      { order: 1, data: { snapshot: first } },
      { order: 2, data: { walletTransfer: replacement } },
    ]);
    expect(updated.walletTransfers).toEqual([replacement]);
  });
});
