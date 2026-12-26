import { describe, expect, it } from 'vitest';
import { findRate } from './findRate';

describe('findRate', () => {
  const global = { USD: 1, EUR: 0.8, RSD: 100 };
  const manual = { id: 'rate', cur1: 'EUR', cur2: 'RSD', rate: 120 };

  it('uses a saved rate in either direction before looking up a global rate', () => {
    expect(findRate([manual], 'RSD', 'EUR', global)).toBe(120);
    expect(findRate([manual], 'EUR', 'RSD', global)).toBe(1 / 120);
    expect(findRate([], 'RSD', 'EUR', global)).toBe(125);
  });

  it('requires an explicit conversion for a custom currency name', () => {
    expect(findRate([], 'Динары', 'Динары')).toBe(1);
    expect(findRate([], 'RSD', 'Динары', global)).toBe(0);
    expect(findRate([{ ...manual, cur1: 'Динары', rate: 1 }], 'RSD', 'Динары')).toBe(1);
  });

  it('does not divide by zero or propagate invalid rates into totals', () => {
    expect(findRate([{ ...manual, rate: 0 }], 'EUR', 'RSD')).toBe(0);
    expect(findRate([], 'EUR', 'RSD', { EUR: 1, RSD: 0 })).toBe(0);
    expect(findRate([], 'EUR', 'RSD', { EUR: Infinity, RSD: 1 })).toBe(0);
  });
});
