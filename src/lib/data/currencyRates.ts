import type { CurrencyRate } from './interfaces';
import { BaseService } from './service';

export class CurrencyRatesService extends BaseService<CurrencyRate> {
  constructor() {
    super('CurrencyRatesService', 'currencyRates', 'currencyRate');
  }

  get $currencyRates() {
    return this.$items;
  }

  /** External rates of USD to other currencies */
  private globalCurrencyRates: Record<string, number> | null = null;

  async getGlobalCurrencyRates(): Promise<Record<string, number>> {
    if (this.globalCurrencyRates) {
      return this.globalCurrencyRates;
    }

    const response = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Exchange rate request failed');
    const data = await response.json();
    if (!data.rates) throw new Error('Missing exchange rates');

    this.globalCurrencyRates = data.rates;

    return data.rates;
  }
}

export const currencyRatesService = new CurrencyRatesService();

export const currencyRatesStore = currencyRatesService.$currencyRates;
