import { derived } from 'svelte/store';
import { operationsStore } from '#lib/data/index.js';
import { calculateBalance, groupBySelectorToMap, pastOperationsPredicate } from '#lib/utils/index.js';
import { storable } from '#lib/storable.js';

export const hideZeroBalanceAccounts = storable(false, 'hideZeroBalanceAccounts');

// Keep native balances available to the editor even when zero rows are hidden in the report.
export const accountBalances = derived(operationsStore, (operations) => {
  const byAccount = groupBySelectorToMap(
    (operations ?? []).filter(pastOperationsPredicate()),
    (item) => item.account.id,
  );
  return new Map(Array.from(byAccount, ([id, items]) => [id, calculateBalance(items)]));
});
