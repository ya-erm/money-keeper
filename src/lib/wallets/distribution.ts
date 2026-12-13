import type { CategoryWalletFilter, VirtualWallet, WalletAllocation } from '#lib/data/interfaces.js';
import { getWalletColor } from './color.js';

export type WalletOption = { id: string; name: string; color: string };
export const initialWalletFilter: CategoryWalletFilter = { selectedIds: null, showDistribution: false };
export const unallocatedWalletId = '';
export const unallocatedWalletColor = 'var(--secondary-text-color)';

/** Split a value using the allocation proportions of the original operation. */
export function splitWalletAmount(
  amount: number,
  allocation: WalletAllocation | undefined,
  value: number,
  knownWalletIds: Pick<ReadonlySet<string>, 'has'>,
): Map<string, number> {
  const amounts = new Map<string, number>();
  const shares = allocation?.shares.filter((share) => Number.isFinite(share.amount) && share.amount > 0) ?? [];
  const allocated = shares.reduce((total, share) => total + share.amount, 0);
  // Old imports can contain allocations above the original amount.
  const base = Math.max(amount, allocated);
  if (!Number.isFinite(base) || amount <= 0 || !allocated) {
    amounts.set(unallocatedWalletId, value);
    return amounts;
  }
  for (const share of shares) {
    const id = knownWalletIds.has(share.walletId) ? share.walletId : unallocatedWalletId;
    amounts.set(id, (amounts.get(id) ?? 0) + (share.amount / base) * value);
  }
  const remainder = base - allocated;
  if (remainder > Number.EPSILON * base) {
    amounts.set(unallocatedWalletId, (amounts.get(unallocatedWalletId) ?? 0) + (remainder / base) * value);
  }
  return amounts;
}

export function walletDistribution(amounts: ReadonlyMap<string, number>, options: WalletOption[]) {
  const segments = options
    .map((option) => ({ ...option, amount: Math.abs(amounts.get(option.id) ?? 0) }))
    .filter(({ amount }) => amount > 0);
  const total = segments.reduce((sum, { amount }) => sum + amount, 0);
  return segments.map(({ amount, ...option }) => ({ ...option, percent: (amount / total) * 100 }));
}

export function operationWalletDistribution(
  amount: number,
  allocation: WalletAllocation | undefined,
  wallets: ReadonlyMap<string, VirtualWallet>,
  unallocatedName: string,
) {
  const amounts = splitWalletAmount(amount, allocation, amount, wallets);
  if (amounts.size === 1 && amounts.has(unallocatedWalletId)) return [];
  const options = Array.from(amounts.keys(), (id) => {
    const wallet = wallets.get(id);
    return wallet
      ? { id, name: wallet.name, color: getWalletColor(wallet) }
      : { id, name: unallocatedName, color: unallocatedWalletColor };
  });
  return walletDistribution(amounts, options);
}
