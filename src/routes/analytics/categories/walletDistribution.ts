import type { WalletAllocation } from '#lib/data/interfaces.js';

export type WalletOption = { id: string; name: string; color: string };
export type WalletFilter = { selectedIds: string[] | null; showDistribution: boolean };
export const initialWalletFilter: WalletFilter = { selectedIds: null, showDistribution: false };
export const unallocatedWalletId = '';

export function walletColor(id: string): string {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return `hsl(${(hash >>> 0) % 360} 65% 48%)`;
}

/** Project cash shares onto the same signed, converted personal amount used by category analytics. */
export function splitWalletAmount(
  amount: number,
  allocation: WalletAllocation | undefined,
  analyticsAmount: number,
  knownWalletIds: ReadonlySet<string>,
): Map<string, number> {
  const amounts = new Map<string, number>();
  const shares = allocation?.shares.filter((share) => Number.isFinite(share.amount) && share.amount > 0) ?? [];
  const allocated = shares.reduce((total, share) => total + share.amount, 0);
  // Old imports can contain allocations above the original amount. Keep the analytics total intact.
  const base = Math.max(amount, allocated);
  if (!Number.isFinite(base) || amount <= 0 || !allocated) {
    amounts.set(unallocatedWalletId, analyticsAmount);
    return amounts;
  }
  for (const share of shares) {
    const id = knownWalletIds.has(share.walletId) ? share.walletId : unallocatedWalletId;
    amounts.set(id, (amounts.get(id) ?? 0) + (share.amount / base) * analyticsAmount);
  }
  const remainder = base - allocated;
  if (remainder > Number.EPSILON * base) {
    amounts.set(unallocatedWalletId, (amounts.get(unallocatedWalletId) ?? 0) + (remainder / base) * analyticsAmount);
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
