import { storable } from '#lib/storable.js';
import type { CustomCurrency } from './directory';

export const customCurrencies = storable<CustomCurrency[]>([], 'custom_currencies');
export const recentCurrencies = storable<string[]>([], 'recent_currencies');

export function rememberCurrency(code: string) {
  if (code) recentCurrencies.update((recent) => [code, ...recent.filter((item) => item !== code)].slice(0, 5));
}
