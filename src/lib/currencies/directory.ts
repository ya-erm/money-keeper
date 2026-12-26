import { currencySymbols } from '#lib/data/currencySymbols.js';
import { currentIsoCurrencyCodes, isSpecializedCurrencyCode, isWithdrawnCurrency } from './iso4217.js';

export type CustomCurrency = { code: string; name: string; symbol: string; crypto?: boolean };
export type CurrencyAppearance = { flag: string; crypto: boolean };
export type CurrencyEntry = CustomCurrency & CurrencyAppearance & { searchText: string };

const cryptoCurrencies: Record<string, [string, string]> = {
  BTC: ['Bitcoin', '₿'],
  XBT: ['Bitcoin', '₿'],
  ETH: ['Ethereum', 'Ξ'],
  LTC: ['Litecoin', 'Ł'],
  BCH: ['Bitcoin Cash', 'BCH'],
  SOL: ['Solana', 'SOL'],
  XNO: ['Nano', 'XNO'],
  TON: ['Toncoin', 'TON'],
  USDT: ['Tether', '₮'],
  USDC: ['USD Coin', 'USDC'],
  DOGE: ['Dogecoin', 'Ð'],
  XRP: ['XRP', 'XRP'],
  BNB: ['BNB', 'BNB'],
};

// Older browser locale data may not have names for newer ISO codes.
const currencyNameFallbacks: Record<string, { en: string; ru: string }> = {
  SLE: { en: 'Sierra Leonean Leone', ru: 'Леоне' },
  XCG: { en: 'Caribbean Guilder', ru: 'Карибский гульден' },
  ZWG: { en: 'Zimbabwe Gold', ru: 'Зимбабвийский золотой' },
};

const builtInCurrencyCodes = [...currentIsoCurrencyCodes, ...Object.keys(cryptoCurrencies)];
const english = new Intl.DisplayNames('en', { type: 'currency', fallback: 'none' });
const regions = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });

export function currencyAppearance(code: string, custom?: CustomCurrency): CurrencyAppearance {
  const upper = code.toUpperCase();
  const crypto = Boolean(custom?.crypto || cryptoCurrencies[upper]);
  const region = upper === 'EUR' ? 'EU' : upper.slice(0, 2);
  const flag =
    !custom &&
    !crypto &&
    /^[A-Z]{3}$/.test(upper) &&
    !upper.startsWith('X') &&
    (english.of(upper) || currencyNameFallbacks[upper]) &&
    regions.of(region)
      ? region.toLowerCase()
      : '';
  return { flag, crypto };
}

export function normalizeCurrencySearch(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim();
}

export function currencyDirectory(locale: string, custom: CustomCurrency[], knownCodes: string[]) {
  const names = new Intl.DisplayNames(locale, { type: 'currency', fallback: 'none' });
  const language = new Intl.Locale(locale).language === 'ru' ? 'ru' : 'en';
  const customByCode = new Map(custom.map((entry) => [entry.code, entry]));
  const codes = new Set(
    [...builtInCurrencyCodes, ...customByCode.keys(), ...knownCodes].filter(
      (code) => code.trim() && !isWithdrawnCurrency(code) && !isSpecializedCurrencyCode(code),
    ),
  );

  return [...codes].map((code): CurrencyEntry => {
    const upper = code.toUpperCase();
    const isIsoShape = /^[A-Z]{3}$/.test(upper);
    const customEntry = customByCode.get(code);
    const crypto = cryptoCurrencies[upper];
    const fallbackName = currencyNameFallbacks[upper];
    const englishName = (isIsoShape ? english.of(upper) : undefined) ?? fallbackName?.en;
    const localizedName = (isIsoShape ? names.of(upper) : undefined) ?? fallbackName?.[language] ?? englishName;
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
    return {
      code,
      name,
      symbol,
      ...currencyAppearance(code, customEntry),
      searchText: normalizeCurrencySearch([code, name, symbol, englishName].filter(Boolean).join(' ')),
    };
  });
}
