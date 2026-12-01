import { describe, expect, it } from 'vitest';
import type { Account, Category, Transaction, VirtualWallet, WalletTransfer } from '../data/interfaces';
import { unallocatedBreakdown } from './unallocated';
import { validateWalletTransfer } from './calculations';
import { reduceJournal, createEmptySnapshot } from '../data/snapshot';

const accounts: Account[] = [
  { id: 'a', name: 'Card A', currency: 'EUR' },
  { id: 'b', name: 'Cash B', currency: 'EUR' },
  { id: 'rsd', name: 'RSD', currency: 'RSD' },
];
const categories: Category[] = [
  { id: 'in', name: 'Income', type: 'IN' },
  { id: 'out', name: 'Expense', type: 'OUT' },
];
const wallets: VirtualWallet[] = [
  { id: 'w', name: 'Wallet' },
  { id: 'other', name: 'Other' },
];
const date = '2026-11-01T12:00:00Z';
const now = new Date('2026-11-30T12:00:00Z');
const operations: Transaction[] = [
  {
    id: 'salary',
    accountId: 'a',
    categoryId: 'in',
    date,
    amount: 1000,
    walletAllocation: { shares: [{ walletId: 'w', amount: 400 }] },
  },
  { id: 'cash', accountId: 'b', categoryId: 'in', date, amount: 300 },
];
function calc(transfers: WalletTransfer[] = [], extra: Transaction[] = [], currentWallets = wallets) {
  return unallocatedBreakdown({
    accounts,
    categories,
    operations: [...operations, ...extra],
    wallets: currentWallets,
    transfers,
    now,
  });
}
const move: WalletTransfer = { id: 'move', toWalletId: 'w', currency: 'EUR', amount: 100, date };

describe('unallocated funds and account provenance', () => {
  it('groups residual income and personal/shared spending by the actual account and currency', () => {
    const eur = calc(
      [],
      [
        {
          id: 'expense',
          accountId: 'b',
          categoryId: 'out',
          date,
          amount: 50,
          walletAllocation: {
            shares: [
              { walletId: 'w', amount: 20 },
              { walletId: 'other', amount: 10 },
            ],
          },
        },
      ],
    )[0];
    expect(eur.amount).toBe(880);
    expect(eur.unattributed).toBe(0);
    expect(eur.accounts.map((row) => row.amount)).toEqual([600, 280]);
  });
  it('keeps old unallocated transfers separate instead of guessing an account', () => {
    const eur = calc([move])[0];
    expect(eur.amount).toBe(800);
    expect(eur.unattributed).toBe(-100);
    expect(eur.accounts.map((row) => row.amount)).toEqual([600, 300]);
  });
  it('attributes new distributions and returns to the selected account without changing the total', () => {
    const outgoing = { ...move, unallocatedAccountId: 'a' };
    const incoming = { id: 'return', fromWalletId: 'w', currency: 'EUR', amount: 50, date, unallocatedAccountId: 'b' };
    const eur = calc([outgoing, incoming])[0];
    expect(eur.amount).toBe(850);
    expect(eur.unattributed).toBe(0);
    expect(eur.accounts.map((row) => row.amount)).toEqual([500, 350]);
    expect(
      calc([{ ...move, unallocatedAccountId: 'rsd' }]).find((group) => group.currency === 'EUR')?.unattributed,
    ).toBe(-100);
  });
  it('includes both legs of bank conversions and retains the unallocated fraction in each currency', () => {
    const result = calc(
      [],
      [
        {
          id: 'eur-out',
          accountId: 'a',
          categoryId: 'out',
          date,
          amount: 120,
          linkedTransactionId: 'rsd-in',
          walletAllocation: { shares: [{ walletId: 'w', amount: 50 }] },
        },
        {
          id: 'rsd-in',
          accountId: 'rsd',
          categoryId: 'in',
          date,
          amount: 14400,
          linkedTransactionId: 'eur-out',
          walletAllocation: { shares: [{ walletId: 'w', amount: 6000 }] },
        },
      ],
    );
    expect(result.find((group) => group.currency === 'EUR')?.amount).toBe(830);
    expect(result.find((group) => group.currency === 'RSD')?.amount).toBe(8400);
  });
  it('ignores future and deleted entries, preserves archived wallets, and reconciles deleted wallets', () => {
    expect(
      calc([
        { ...move, date: '2027-01-01' },
        { ...move, id: 'deleted', deleted: true },
      ])[0].amount,
    ).toBe(900);
    expect(calc([], [], [{ ...wallets[0], archived: true }, wallets[1]])[0].amount).toBe(900);
    expect(calc([], [], [{ ...wallets[0], deleted: true }, wallets[1]])[0].amount).toBe(1300);
    const result = calc(
      [{ id: 'internal', fromWalletId: 'w', toWalletId: 'other', currency: 'EUR', amount: 30, date }],
      [],
      [wallets[1]],
    )[0];
    expect(result.amount).toBe(1270);
    expect(result.unattributed).toBe(-30);
    expect(result.accounts.reduce((sum, row) => sum + row.amount, 0) + result.unattributed).toBe(result.amount);
  });
  it('rejects a mismatching account or an account on an internal wallet-to-wallet transfer', () => {
    expect(validateWalletTransfer({ ...move, unallocatedAccountId: 'a' }, wallets, accounts)).toBe(true);
    expect(validateWalletTransfer({ ...move, unallocatedAccountId: 'rsd' }, wallets, accounts)).toBe(false);
    expect(validateWalletTransfer({ ...move, unallocatedAccountId: 'missing' }, wallets, accounts)).toBe(false);
    expect(
      validateWalletTransfer({ ...move, fromWalletId: 'other', unallocatedAccountId: 'a' }, wallets, accounts),
    ).toBe(false);
    expect(validateWalletTransfer({ ...move, fromWalletId: '', toWalletId: undefined }, wallets, accounts)).toBe(false);
    expect(validateWalletTransfer(move, wallets, accounts)).toBe(true);
  });
  it('round-trips the optional attribution through journal snapshots without adding bank operations', () => {
    const transfer = { ...move, unallocatedAccountId: 'a' };
    const snapshot = { ...createEmptySnapshot(), accounts, virtualWallets: wallets, operations };
    const result = reduceJournal([
      { order: 1, data: { snapshot } },
      { order: 2, data: { walletTransfer: JSON.parse(JSON.stringify(transfer)) } },
    ]);
    expect(result.walletTransfers?.[0].unallocatedAccountId).toBe('a');
    expect(result.operations).toEqual(operations);
  });
});
