import { derived, writable } from 'svelte/store';
import { currencyRatesService, currencyRatesStore, memberSettingsStore } from '#lib/data/index.js';
import { findRate } from '#lib/utils/findRate.js';

// Load on the first unmatched pair. A new subscription can retry after an offline session.
const globalRates = writable<Record<string, number> | undefined>(undefined, (set) => {
  set(undefined);
});
let loading = false;

export const conversionRates = derived(
  [currencyRatesStore, memberSettingsStore, globalRates],
  ([rates, settings, global]) => {
    const mainCurrency = settings?.currency ?? 'USD';
    const cache = new Map<string, number>();
    const pending = (currency: string) => !global && /^[A-Z]{3}$/i.test(mainCurrency) && /^[A-Z]{3}$/i.test(currency);
    const getRate = (currency: string) => {
      const cached = cache.get(currency);
      if (cached !== undefined) return cached;
      const value = findRate(rates, mainCurrency, currency, global);
      cache.set(currency, value);
      if (!value && pending(currency) && !loading) {
        loading = true;
        void currencyRatesService
          .getGlobalCurrencyRates()
          .then((result) => globalRates.set(result ?? {}))
          .catch(() => globalRates.set({}))
          .finally(() => (loading = false));
      }
      return value;
    };
    return { mainCurrency, getRate, pending };
  },
);
