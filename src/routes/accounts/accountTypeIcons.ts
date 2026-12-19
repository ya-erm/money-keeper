import type { AccountType } from '#lib/data/accountProduct.js';

export const accountTypeIcons: Record<AccountType, string> = {
  cash: 'mdi:cash-multiple',
  bank: 'mdi:bank-outline',
  credit_card: 'mdi:credit-card-outline',
  savings: 'mdi:piggy-bank-outline',
  deposit: 'mdi:safe-square-outline',
  brokerage: 'mdi:chart-line',
  crypto: 'mdi:bitcoin',
  other: 'mdi:shape-outline',
};
