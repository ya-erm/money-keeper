import { describe, expect, it } from 'vitest';
import { currencyDirectory, normalizeCurrencySearch } from './directory';
import { isCurrencyCode } from './codes';

describe('currency directory', () => {
  it('combines localized names, English searches, flags and symbols', () => {
    const eur = currencyDirectory('ru-RU', [], []).find(({ code }) => code === 'EUR');
    expect(eur).toMatchObject({ name: 'Евро', symbol: '€', flag: 'eu' });
    expect(eur?.searchText).toContain(normalizeCurrencySearch('Euro'));
  });

  it('only offers current ISO codes even when withdrawn codes are present in saved data', () => {
    const directory = currencyDirectory('ru-RU', [{ code: 'HRK', name: 'Kuna', symbol: 'kn' }], ['bgN', 'BYR']);
    const codes = directory.map(({ code }) => code);
    expect(codes).toEqual(expect.arrayContaining(['BYN', 'EUR', 'XCG', 'ZWG']));
    for (const withdrawn of ['ANG', 'BGN', 'bgN', 'BYR', 'HRK', 'SLL', 'ZWL']) {
      expect(codes).not.toContain(withdrawn);
    }
  });

  it('keeps existing codes intact and includes custom and crypto codes', () => {
    const directory = currencyDirectory('en', [{ code: '1COIN', name: 'Test Coin', symbol: '✦' }], ['btc', 'local']);
    expect(directory).toContainEqual(expect.objectContaining({ code: 'btc', symbol: '₿', crypto: true }));
    expect(directory).toContainEqual(expect.objectContaining({ code: 'local', name: 'Local' }));
    expect(directory).toContainEqual(expect.objectContaining({ code: 'USDT', name: 'Tether' }));
    expect(directory).toContainEqual(expect.objectContaining({ code: '1COIN', name: 'Test Coin', symbol: '✦' }));
    expect(['EUR', 'USDT', '1COIN', 'btc'].every(isCurrencyCode)).toBe(true);
    expect(['', '123', 'US D'].some(isCurrencyCode)).toBe(false);
  });
});
