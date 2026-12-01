import { derived } from 'svelte/store';
import { accountsStore, accountsService } from '#lib/data/accounts.js';
import {
  categoriesStore,
  SYSTEM_CATEGORY_TRANSFER_IN,
  SYSTEM_CATEGORY_TRANSFER_OUT,
  SYSTEM_CATEGORY_DEBT_IN,
  SYSTEM_CATEGORY_DEBT_OUT,
} from '#lib/data/categories.js';
import { operationsStore } from '#lib/data/operations.js';
import { walletsStore, walletTransfersStore } from '#lib/data/wallets.js';
import { unallocatedBreakdown } from './unallocated.js';
import { walletBalance, walletEntries } from './calculations.js';

const walletAccountingStore = derived(
  [walletsStore, accountsStore, categoriesStore, operationsStore, walletTransfersStore],
  ([wallets, accounts, categories, operations, transfers]) => {
    const allAccounts = [...accounts, ...accountsService.deletedItems];
    const allCategories = [
      ...categories,
      SYSTEM_CATEGORY_TRANSFER_IN,
      SYSTEM_CATEGORY_TRANSFER_OUT,
      SYSTEM_CATEGORY_DEBT_IN,
      SYSTEM_CATEGORY_DEBT_OUT,
    ];
    const currencies = [
      ...new Set([
        ...allAccounts.map((account) => account.currency),
        ...transfers.map((transfer) => transfer.currency),
      ]),
    ].sort();
    const entriesByWallet = new Map(
      wallets.map((wallet) => [wallet.id, walletEntries(wallet, operations, allCategories, allAccounts, transfers)]),
    );
    const balances = new Map(
      wallets.map((wallet) => {
        const entries = entriesByWallet.get(wallet.id) ?? [];
        return [wallet.id, currencies.map((currency) => ({ currency, amount: walletBalance(entries, currency) }))];
      }),
    );
    const unallocated = unallocatedBreakdown({
      accounts: allAccounts,
      categories: allCategories,
      operations,
      wallets,
      transfers,
      entriesByWallet,
    });
    balances.set(
      '',
      unallocated.map(({ currency, amount }) => ({ currency, amount })),
    );
    return { balances, unallocated };
  },
);

export const walletOverviewStore = derived(walletAccountingStore, (value) => value.balances);
export const unallocatedOverviewStore = derived(walletAccountingStore, (value) => value.unallocated);
