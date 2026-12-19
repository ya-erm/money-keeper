import { describe, expect, it } from 'vitest';
import type { Account } from '#lib/data/interfaces.js';
import type { MessageFormatter } from '#lib/translate/types.js';
import { accountGroups, assignAccount, resolveGrouping, uniqueGroups } from './model';

const t: MessageFormatter = (id) => id;
const accounts: Account[] = [
  { id: '1', name: 'A', currency: 'USD', product: { type: 'cash' } },
  { id: '2', name: 'B', currency: 'MyCode', product: { type: 'cash' } },
  { id: '3', name: 'C', currency: 'USD', product: { type: 'other' } },
  { id: '4', name: 'D', currency: 'USD', archived: true },
];
const groups = [
  { id: 'one', name: 'One', accountIds: ['1', '1', '2'] },
  { id: 'two', name: 'Two', accountIds: ['1', '3'] },
  { id: 'empty', name: 'Empty' },
];

describe('account grouping', () => {
  it('derives currency groups from current accounts including custom codes', () => {
    const resolve = (items: Account[]) => resolveGrouping('auto:currency', [], items, t)?.groups;
    expect(resolve(accounts)).toMatchObject([
      { name: 'USD', accountIds: ['1', '3', '4'] },
      { name: 'MyCode', accountIds: ['2'] },
    ]);
    expect(resolve([...accounts, { id: '5', name: 'E', currency: 'MyCode' }])?.[1].accountIds).toEqual(['2', '5']);
    expect(resolve([{ ...accounts[1], currency: 'EUR' }])).toMatchObject([{ name: 'EUR', accountIds: ['2'] }]);
  });
  it('keeps unspecified types separate from Other', () => {
    expect(resolveGrouping('auto:type', [], accounts, t)?.groups).toMatchObject([
      { name: 'accounts.type.cash', accountIds: ['1', '2'] },
      { name: 'accounts.type.other', accountIds: ['3'] },
      { name: 'analytics.groupings.no_type', accountIds: ['4'] },
    ]);
  });
  it('keeps the first assignment for old duplicates without changing the saved grouping', () => {
    const manual = [{ id: 'm', name: 'Budget', groups }];
    expect(resolveGrouping('m', manual, accounts, t)).toBe(manual[0]);
    expect(resolveGrouping('missing', manual, accounts, t)).toBeNull();
    expect(resolveGrouping(null, manual, accounts, t)).toBeNull();
    expect(accountGroups(groups).get('1')?.id).toBe('one');
    const draft = uniqueGroups(groups);
    expect(draft.map((g) => g.accountIds)).toEqual([['1', '2'], ['3'], []]);
    const moved = assignAccount(draft, '1', 'two');
    expect(moved.map((g) => g.accountIds)).toEqual([['2'], ['3', '1'], []]);
    expect(accountGroups(assignAccount(moved, '1', '')).has('1')).toBe(false);
    expect(groups[0].accountIds).toEqual(['1', '1', '2']);
    expect(groups[1].accountIds).toEqual(['1', '3']);
  });
});

it('matches personalized colors by mode and key across account order and language changes', () => {
  const palette = {
    'auto:currency:MyCode': '#123abc',
    'auto:type:cash': '#00ff55',
    'auto:type:': '#dd8844',
    'auto:currency:USD': 'invalid',
  };
  const byCurrency = resolveGrouping('auto:currency', [], [...accounts].reverse(), t, palette);
  expect(byCurrency?.groups?.find((g) => g.name === 'MyCode')?.color).toBe('#123abc');
  expect(byCurrency?.groups?.find((g) => g.name === 'USD')?.color).toMatch(/^#[a-f0-9]{6}$/);
  const byType = resolveGrouping('auto:type', [], accounts, () => 'Перевод', palette);
  expect(byType?.groups?.find((g) => g.id === 'auto:type:cash')?.color).toBe('#00ff55');
  expect(byType?.groups?.find((g) => g.id === 'auto:type:')?.color).toBe('#dd8844');
});
