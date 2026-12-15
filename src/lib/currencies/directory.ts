import { currencySymbols } from '#lib/data/currencySymbols.js';
import { currentIsoCurrencyCodes, isWithdrawnCurrency } from './iso4217.js';

export type CustomCurrency = { code: string; name: string; symbol: string };
export type CurrencyEntry = CustomCurrency & { flag: string; searchText: string; crypto: boolean };

const cryptoCurrencies: Record<string, [string, string]> = {
  BTC: ['Bitcoin', '₿'],
  XBT: ['Bitcoin', '₿'],
  ETH: ['Ethereum', 'Ξ'],
  LTC: ['Litecoin', 'Ł'],
  BCH: ['Bitcoin Cash', 'BCH'],
  SOL: ['Solana', 'SOL'],
  TON: ['Toncoin', 'TON'],
  USDT: ['Tether', '₮'],
  USDC: ['USD Coin', 'USDC'],
  DOGE: ['Dogecoin', 'Ð'],
  XRP: ['XRP', 'XRP'],
  BNB: ['BNB', 'BNB'],
};

const builtInCurrencyCodes = [...currentIsoCurrencyCodes, ...Object.keys(cryptoCurrencies)];

export function normalizeCurrencySearch(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim();
}

export function currencyDirectory(locale: string, custom: CustomCurrency[], knownCodes: string[]) {
  const names = new Intl.DisplayNames(locale, { type: 'currency', fallback: 'none' });
  const english = new Intl.DisplayNames('en', { type: 'currency', fallback: 'none' });
  const regions = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
  const customByCode = new Map(custom.map((entry) => [entry.code, entry]));
  const codes = new Set(
    [...builtInCurrencyCodes, ...customByCode.keys(), ...knownCodes].filter(
      (code) => code.trim() && !isWithdrawnCurrency(code),
    ),
  );

  return [...codes].map((code): CurrencyEntry => {
    const upper = code.toUpperCase();
    const isIsoShape = /^[A-Z]{3}$/.test(upper);
    const customEntry = customByCode.get(code);
    const crypto = cryptoCurrencies[upper];
    const englishName = isIsoShape ? english.of(upper) : undefined;
    const localizedName = (isIsoShape ? names.of(upper) : undefined) ?? englishName;
    const name = (customEntry?.name || crypto?.[0] || localizedName || code).replace(/^\p{Ll}/u, (initial) =>
      initial.toLocaleUpperCase(locale),
    );
    const symbol =
      customEntry?.symbol ||
      crypto?.[1] ||
      currencySymbols[upper] ||
      (localizedName
        ? new Intl.NumberFormat(locale, { style: 'currency', currency: upper, currencyDisplay: 'narrowSymbol' })
            .formatToParts(0)
            .find((part) => part.type === 'currency')?.value
        : '') ||
      code;
    const region = upper === 'EUR' ? 'EU' : upper.slice(0, 2);
    const flag =
      !customEntry && !crypto && localizedName && !upper.startsWith('X') && regions.of(region)
        ? region.toLowerCase()
        : '';
    return {
      code,
      name,
      symbol,
      flag,
      crypto: Boolean(crypto),
      searchText: normalizeCurrencySearch([code, name, symbol, englishName].filter(Boolean).join(' ')),
    };
  });
}
