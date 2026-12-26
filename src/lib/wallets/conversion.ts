import type { CurrencyRate } from '../data/interfaces';
import { fromMinor, toMinor } from '../debts/calculations';
import { savingsConversionRate } from './savingsGoal';

export type ConversionDraft = {
  walletId: string;
  currency: string;
  amount?: number;
  targetCurrency: string;
  targetAmount?: number;
  sourceAccountId?: string;
  targetAccountId?: string;
  useRate: boolean;
};

export function convertedAmount(amount: number | undefined, rate: number, currency: string) {
  if (!amount || amount <= 0) return undefined;
  const minor = toMinor(amount * rate, currency);
  return Number.isSafeInteger(minor) && minor > 0 ? fromMinor(minor, currency) : undefined;
}

export function suggestConversion(
  walletId: string,
  balances: { currency: string; amount: number }[],
  preferred: string,
  rates: CurrencyRate[],
  hideBalances: boolean,
): ConversionDraft {
  const sources = balances.filter((item) => item.amount > 0);
  const deficit = balances.find((item) => item.amount < 0);
  const fallback = balances.find((item) => item.currency !== deficit?.currency)?.currency;
  const currency =
    sources.find((item) => item.currency === preferred)?.currency ??
    sources[0]?.currency ??
    (preferred !== deficit?.currency ? preferred : (fallback ?? ''));
  const targetCurrency = deficit?.currency ?? balances.find((item) => item.currency !== currency)?.currency ?? '';
  const rate = savingsConversionRate(rates, currency, targetCurrency);
  // Keep the exact deficit, even if the source amount needs rounding.
  const targetAmount = !hideBalances && deficit ? -deficit.amount : undefined;
  return {
    walletId,
    currency,
    targetCurrency,
    targetAmount,
    amount: rate ? convertedAmount(targetAmount, 1 / rate, currency) : undefined,
    useRate: true,
  };
}
