import type { Account, Category, Transaction, VirtualWallet, WalletTransfer } from '../data/interfaces';
import { fromMinor, toMinor } from '../debts/calculations';
import { walletCurrencies, walletBalance, walletEntries, type WalletEntry } from './calculations';

type Operation = Transaction & { account?: Pick<Account, 'currency'>; category?: Pick<Category, 'type'> };
export type UnallocatedCurrency = {
  currency: string;
  amount: number;
  accounts: { account: Account; amount: number }[];
  unattributed: number;
};

/** Reconcile account provenance against the existing real-money-minus-wallets total. */
export function unallocatedBreakdown({
  accounts,
  categories,
  operations,
  wallets,
  transfers,
  now = new Date(),
  entriesByWallet,
}: {
  accounts: Account[];
  categories: Category[];
  operations: Operation[];
  wallets: VirtualWallet[];
  transfers: WalletTransfer[];
  now?: Date;
  entriesByWallet?: Map<string, WalletEntry[]>;
}): UnallocatedCurrency[] {
  const current = (item: { date: string; deleted?: boolean }) =>
    !item.deleted && Number.isFinite(Date.parse(item.date)) && Date.parse(item.date) <= now.getTime();
  const activeWallets = wallets.filter((wallet) => !wallet.deleted);
  const accountMap = new Map(accounts.map((account) => [account.id, account]));
  const categoryMap = new Map(categories.map((category) => [category.id, category]));
  const ledger =
    entriesByWallet ??
    new Map(
      activeWallets.map((wallet) => [
        wallet.id,
        walletEntries(wallet, operations, categories, accounts, transfers, now),
      ]),
    );
  const assigned = new Map<string, number>();
  const accountAmounts = new Map<string, number>();
  function adjustUnallocated(accountId: string | undefined, currency: string, delta: number) {
    if (!accountId || accountMap.get(accountId)?.currency !== currency) return;
    accountAmounts.set(accountId, (accountAmounts.get(accountId) ?? 0) + toMinor(delta, currency));
  }
  for (const wallet of activeWallets)
    for (const entry of ledger.get(wallet.id) ?? []) {
      if (entry.operation)
        assigned.set(
          entry.operation.id,
          (assigned.get(entry.operation.id) ?? 0) + toMinor(entry.amount, entry.currency),
        );
      const transfer = entry.transfer;
      if (!transfer) continue;
      const target = transfer.conversion;
      if (target) {
        adjustUnallocated(target.sourceAccountId, entry.currency, -entry.amount);
        adjustUnallocated(target.targetAccountId, target.currency, -target.amount);
      } else if (!transfer.fromWalletId || !transfer.toWalletId) {
        adjustUnallocated(transfer.unallocatedAccountId, entry.currency, -entry.amount);
      }
    }
  const real = new Map<string, number>();
  for (const operation of operations.filter(current)) {
    const account = accountMap.get(operation.accountId);
    const currency = operation.account?.currency ?? account?.currency;
    const direction = operation.category?.type ?? categoryMap.get(operation.categoryId)?.type;
    if (!currency || !direction) continue;
    const amount = toMinor(operation.amount * (direction === 'IN' ? 1 : -1), currency);
    real.set(currency, (real.get(currency) ?? 0) + amount);
    if (account)
      accountAmounts.set(
        account.id,
        (accountAmounts.get(account.id) ?? 0) + amount - (assigned.get(operation.id) ?? 0),
      );
  }
  const currencies = walletCurrencies(accounts, transfers).sort();
  return currencies.map((currency) => {
    const allocated = activeWallets.reduce(
      (sum, wallet) => sum + toMinor(walletBalance(ledger.get(wallet.id) ?? [], currency), currency),
      0,
    );
    const total = (real.get(currency) ?? 0) - allocated;
    const rows = accounts
      .filter((account) => account.currency === currency)
      .map((account) => ({ account, amount: fromMinor(accountAmounts.get(account.id) ?? 0, currency) }));
    const attributed = rows.reduce((sum, row) => sum + toMinor(row.amount, currency), 0);
    return {
      currency,
      amount: fromMinor(total, currency),
      accounts: rows,
      unattributed: fromMinor(total - attributed, currency),
    };
  });
}
