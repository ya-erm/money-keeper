import { describe, expect, it } from 'vitest';
import dayjs from 'dayjs';
import type { Account, TransactionViewModel } from '#lib/data/interfaces.js';
import { getAccountBalanceChartData } from './balance/chartData';
import { incomeSeries, netColor, gain, loss } from './income-expenses/series';
import { bucketUnit, buckets, preset, calendarTicks } from './period';

const account: Account = { id: 'a', name: 'Card', currency: 'EUR' };
const operation = (date: string, amount: number, type: 'IN' | 'OUT' = 'IN'): TransactionViewModel => ({
  id: date,
  date,
  amount,
  account,
  accountId: 'a',
  category: { id: type, name: type, type },
  categoryId: type,
  tags: [],
});
const date = dayjs('2024-02-29');
const day = { start: date, end: date.endOf('day') };
const operations = [
  operation('2024-02-28T23:59:59', 50),
  operation('2024-02-29T00:00:00', 20),
  operation('2024-02-29T23:59:59.999', 5, 'OUT'),
  operation('2024-03-01T00:00:00', 100),
];

describe('analytics periods', () => {
  it('includes both boundaries of a single day and carries forward the opening balance', () => {
    const result = getAccountBalanceChartData({
      accounts: [account],
      operations,
      startDate: day.start,
      endDate: day.end,
      step: 'day',
      findRateFn: () => 2,
    });
    expect(result.map((item) => item.sum)).toEqual([130]);
    const flow = incomeSeries(operations, day, () => 2, { a: true });
    expect(flow).toMatchObject([{ income: 40, expenses: 10, hidden: true }]);
  });
  it('keeps only dates inside partial months and respects personal shares and exclusions', () => {
    const range = { start: dayjs('2024-02-15'), end: dayjs('2024-05-10').endOf('day') };
    const flow = incomeSeries(
      [
        operation('2024-02-14', 20),
        operation('2024-02-15', 32),
        { ...operation('2024-02-16', 100), excludeFromAnalysis: true },
        { ...operation('2024-03-20', 100), linkedTransactionId: 't' },
        { ...operation('2024-04-04', 10, 'OUT'), debt: { kind: 'expense', personalAmount: 3, shares: [] } },
        operation('2024-05-10', 10),
        operation('2024-05-11', 90),
      ],
      range,
      () => 1,
      {},
    );
    expect(flow.map((row) => row.income - row.expenses)).toEqual([32, 0, -3, 10]);
    expect(flow.map((row) => netColor(row.income - row.expenses))).toEqual([gain, '#888888', loss, gain]);
  });
  it('puts grid lines on month boundaries across a leap day and partial months', () => {
    const range = { start: dayjs('2023-12-19'), end: dayjs('2024-03-10') };
    const ticks = calendarTicks(range, 'day');
    expect(ticks.autoSkip).toBe(false);
    const lines = buckets(range, 'day').filter((_, i) => ticks.callback?.(i) !== null);
    expect(lines.map((date) => date.format('YYYY-MM-DD'))).toEqual(['2024-01-01', '2024-02-01', '2024-03-01']);
  });
  it('keeps short daily labels horizontal and inside both edges of the plot', () => {
    const range = preset(1, dayjs('2026-12-22'), true);
    const ticks = calendarTicks(range, 'day');
    expect(ticks.align).toBe('inner');
    expect(ticks.maxRotation).toBe(0);
    expect(ticks.autoSkip).toBe(false);
    expect(
      buckets(range, 'day')
        .map((_, i) => ticks.callback?.(i))
        .filter(Boolean),
    ).toEqual(['01.12', '06.12', '12.12', '17.12', '22.12']);
    expect(calendarTicks(day, 'day').callback?.(0)).toBe('29.02');
    const crossing = calendarTicks({ start: dayjs('2024-12-31'), end: dayjs('2025-01-02') }, 'day');
    expect([0, 1, 2].map((i) => crossing.callback?.(i))).toEqual(['31.12', '01.01', '02.01']);
  });
  it('retains all 24 monthly grid lines while thinning labels', () => {
    const ticks = calendarTicks(preset(24, date), 'month');
    const labels = Array.from({ length: 24 }, (_, i) => ticks.callback?.(i));
    expect(labels.filter(Boolean)).toHaveLength(5);
    expect(labels).not.toContain(null);
  });
  it('keeps long range labels horizontal and inside the plot', () => {
    const ticks = calendarTicks({ start: dayjs('2023-01-01'), end: dayjs('2026-12-21') }, 'month');
    expect(ticks.align).toBe('inner');
    expect(ticks.maxRotation).toBe(0);
    const labels = Array.from({ length: 48 }, (_, i) => ticks.callback?.(i)).filter(Boolean);
    expect(labels).toEqual(
      ['2023-01', '2024-01', '2025-01', '2026-01', '2026-12'].map((value) => [
        dayjs(value).format('MMM'),
        dayjs(value).format('YYYY'),
      ]),
    );
  });
  it('selects complete calendar months, including year boundaries', () => {
    const period = preset(3, date);
    expect(buckets(period, bucketUnit(period)).map((d) => d.format('YYYY-MM'))).toEqual([
      '2023-12',
      '2024-01',
      '2024-02',
    ]);
    expect(buckets(period, bucketUnit(period, true))).toHaveLength(91);
  });
});
