import type { CurrencyRate } from '#lib/data/interfaces.js';
import { findCurrencyRate } from './findCurrencyRate';

export function findRate(
  currencyRates: CurrencyRate[],
  mainCurrency: string,
  currency: string,
  globalRates?: Record<string, number>,
) {
  if (!currency || !mainCurrency) return 0;
  if (currency === mainCurrency) {
    return 1;
  }
  const rate = findCurrencyRate(currencyRates, mainCurrency, currency);
  if (rate && Number.isFinite(rate.rate) && rate.rate > 0) {
    const value = rate.cur1 === currency ? rate.rate : 1 / rate.rate;
    if (Number.isFinite(value)) return value;
  }
  const from = globalRates?.[currency.toUpperCase()] ?? 0;
  const to = globalRates?.[mainCurrency.toUpperCase()] ?? 0;
  return from > 0 && to > 0 && Number.isFinite(to / from) ? to / from : 0;
}
