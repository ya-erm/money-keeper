import type { TransactionViewModel } from '#lib/data/interfaces.js';

// Both directions of a debt settlement have the same display name and zero personal amount.
export const debtGroupId = 'system-debt';

export function categoryGroupId(transaction: TransactionViewModel): string | null {
  if (transaction.excludeFromAnalysis || transaction.linkedTransactionId) return null;
  if (!transaction.category.system) return transaction.categoryId;
  return transaction.debt ? debtGroupId : null;
}
