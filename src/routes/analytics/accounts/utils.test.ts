import { expect, it } from 'vitest';
import { accountChartSlices } from './utils';
import type { GroupSummary } from './interfaces';

it('aligns the group and account rings for overdrafts and unassigned accounts', () => {
  const group = (groupId: string, values: number[]): GroupSummary => ({
    groupId,
    percentages: 0,
    ratedBalance: values.reduce((sum, value) => sum + value, 0),
    accountSummaries: values.map((value, i) => ({
      account: { id: groupId + i, name: 'Account ' + i, currency: 'USD', tags: [] },
      color: '#328bd8',
      ratedBalance: value,
      balance: value,
      percentages: 0,
    })),
  });
  const groups = [group('g', [50, -70, 0, 20]), group('', [30])];
  const slices = accountChartSlices(groups, true, 'Unassigned', (account) => account.id === 'g0');
  expect(slices.map((s) => s.value)).toEqual([70, 30]);
  expect(slices[0].hidden).toBe(true);
  expect(slices[0].children?.map((s) => s.value)).toEqual([50, 0, 0, 20]);
  expect(slices[1].children?.[0]).toMatchObject({ value: 30, shortLabel: '5', hidden: false });
  expect(accountChartSlices(groups, false, 'Unassigned', () => false).map((s) => s.value)).toEqual([50, 0, 0, 20, 30]);
});
