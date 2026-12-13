import { describe, expect, it } from 'vitest';
import {
  splitWalletAmount,
  unallocatedWalletId as unallocated,
  walletDistribution,
} from '#lib/wallets/distribution.js';

describe('analytics wallet amounts', () => {
  const knownWallets = new Set(['travel', 'home']);

  it('uses the converted personal amount while keeping the original wallet proportions', () => {
    const allocation = {
      shares: [
        { walletId: 'travel', amount: 30 },
        { walletId: 'home', amount: 20 },
      ],
    };
    expect(splitWalletAmount(100, allocation, -80, knownWallets)).toEqual(
      new Map([
        ['travel', -24],
        ['home', -16],
        [unallocated, -40],
      ]),
    );
  });

  it('includes unallocated operations and wallet IDs missing from an old backup', () => {
    expect(splitWalletAmount(20, undefined, 40, knownWallets)).toEqual(new Map([[unallocated, 40]]));
    const allocation = {
      shares: [
        { walletId: 'missing', amount: 50 },
        { walletId: 'home', amount: 25 },
      ],
    };
    expect(splitWalletAmount(100, allocation, 200, knownWallets)).toEqual(
      new Map([
        [unallocated, 150],
        ['home', 50],
      ]),
    );
  });

  it('normalizes an older allocation above the original amount', () => {
    const allocation = {
      shares: [
        { walletId: 'travel', amount: 60 },
        { walletId: 'home', amount: 60 },
      ],
    };
    expect(splitWalletAmount(100, allocation, -100, knownWallets)).toEqual(
      new Map([
        ['travel', -50],
        ['home', -50],
      ]),
    );
  });

  it('does not count a floating-point rounding remainder as an unallocated share', () => {
    const allocation = {
      shares: [
        { walletId: 'travel', amount: 0.1 },
        { walletId: 'home', amount: 0.7 },
      ],
    };
    expect(splitWalletAmount(0.8, allocation, -0.8, knownWallets).has(unallocated)).toBe(false);
  });

  it('scales visible contributions to a full bar and omits zero segments', () => {
    const options = [
      { id: 'travel', name: 'Travel', color: 'blue' },
      { id: 'home', name: 'Home', color: 'green' },
      { id: '', name: 'Unallocated', color: 'gray' },
    ];
    expect(
      walletDistribution(
        new Map([
          ['travel', -60],
          ['home', -20],
        ]),
        options,
      ),
    ).toEqual([
      { ...options[0], percent: 75 },
      { ...options[1], percent: 25 },
    ]);
  });
});
