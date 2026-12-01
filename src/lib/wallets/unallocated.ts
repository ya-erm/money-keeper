import type { Account, Category, Transaction, VirtualWallet, WalletTransfer } from '../data/interfaces';
import { fromMinor, toMinor } from '../debts/calculations';
import { walletBalance, walletEntries, type WalletEntry } from './calculations';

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
  const walletIds = new Set(activeWallets.map((wallet) => wallet.id));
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
  for (const wallet of activeWallets)
    for (const entry of ledger.get(wallet.id) ?? []) {
      if (entry.operation)
        assigned.set(
          entry.operation.id,
          (assigned.get(entry.operation.id) ?? 0) + toMinor(entry.amount, entry.currency),
        );
    }
  const real = new Map<string, number>();
  const accountAmounts = new Map<string, number>();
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
  for (const transfer of transfers.filter(current)) {
    if (!transfer.unallocatedAccountId || (transfer.fromWalletId && transfer.toWalletId)) continue;
    const account = accountMap.get(transfer.unallocatedAccountId);
    if (!account || account.currency !== transfer.currency) continue;
    const delta = Number(walletIds.has(transfer.fromWalletId ?? '')) - Number(walletIds.has(transfer.toWalletId ?? ''));
    accountAmounts.set(
      account.id,
      (accountAmounts.get(account.id) ?? 0) + delta * toMinor(transfer.amount, transfer.currency),
    );
  }
  const currencies = [
    ...new Set([
      ...accounts.map((account) => account.currency),
      ...transfers.filter((transfer) => !transfer.deleted).map((transfer) => transfer.currency),
    ]),
  ].sort();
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
