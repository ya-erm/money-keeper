import dayjs from 'dayjs';

export const accountTypes = [
  'cash',
  'bank',
  'credit_card',
  'savings',
  'deposit',
  'brokerage',
  'crypto',
  'other',
] as const;

export type AccountType = (typeof accountTypes)[number];

export type AccountProduct =
  | { type: Exclude<AccountType, 'savings' | 'deposit'> }
  | { type: 'savings'; annualRate?: number }
  | {
      type: 'deposit';
      /** Percentage points per year. Dates are local calendar dates, without a time zone. */
      annualRate?: number;
      openedOn?: string;
      termMonths?: number;
      maturesOn?: string;
      autoRenew: boolean;
    };

// Accounts saved on the preview before the type list was simplified.
export function normalizeAccountProduct(
  product: AccountProduct | { type: 'card' | 'current' | 'electronic_wallet' } | undefined,
): AccountProduct | undefined {
  switch (product?.type) {
    case 'card':
    case 'current':
      return { type: 'bank' };
    case 'electronic_wallet':
      return { type: 'other' };
    default:
      return product;
  }
}

// The end date must fit the four-digit years supported by the form and backups.
export function maxTermMonths(openedOn: string): number {
  const start = openedOn ? dayjs(openedOn) : null;
  return start ? (9999 - start.year()) * 12 + 11 - start.month() : 9999 * 12 - 1;
}

export function maturityDate(openedOn: string, months: number): string {
  if (!openedOn || !Number.isInteger(months) || months <= 0) return '';
  const end = dayjs(openedOn).add(months, 'month');
  return end.isValid() && end.year() <= 9999 ? end.format('YYYY-MM-DD') : '';
}

/** A bank may use a fixed number of days. Never round such terms to whole months. */
export function wholeMonths(openedOn: string, maturesOn: string): number | undefined {
  if (!openedOn || !maturesOn || openedOn >= maturesOn) return;
  const start = dayjs(openedOn);
  const end = dayjs(maturesOn);
  const months = (end.year() - start.year()) * 12 + end.month() - start.month();
  return maturityDate(openedOn, months) === maturesOn ? months : undefined;
}
