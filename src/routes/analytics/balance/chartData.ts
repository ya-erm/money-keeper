import { buckets } from '../period';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';

import type { Account, TransactionViewModel } from '#lib/data/interfaces.js';
import { calculateBalance } from '#lib/utils/index.js';

type AccountBalance = {
  balance: number;
  ratedBalance: number;
};

type BalanceChartItem = {
  date: Date;
  accountBalance: Record<string, AccountBalance>;
  sum: number;
};

type Options = {
  accounts: Account[];
  operations: TransactionViewModel[];
  startDate: Dayjs;
  endDate: Dayjs;
  step: 'day' | 'month' | 'year';
  findRateFn: (currency: string) => number;
};

export function getAccountBalanceChartData({
  accounts,
  operations,
  startDate,
  step,
  endDate,
  findRateFn,
}: Options): BalanceChartItem[] {
  const periods = buckets({ start: startDate, end: endDate }, step).map((date) => ({
    date,
    operationsByAccount: new Map<string, TransactionViewModel[]>(),
  }));
  // Pre-period operations establish the opening balance. Exclude operations after the exact end, even in a partial month.
  for (const operation of operations) {
    const date = dayjs(operation.date);
    if (!date.isValid() || date.isAfter(endDate)) continue;
    const index = Math.max(0, date.startOf(step).diff(periods[0].date, step));
    const byAccount = periods[index].operationsByAccount;
    const previous = byAccount.get(operation.account.id);
    if (previous) previous.push(operation);
    else byAccount.set(operation.account.id, [operation]);
  }

  const items: BalanceChartItem[] = [];

  periods.forEach((bucket) => {
    const accountBalance = accounts.reduce((acc: Record<string, AccountBalance>, account) => {
      const previousItem = items[items.length - 1];
      const previousBalance = previousItem?.accountBalance[account.id].balance ?? 0;
      const operationsByDate = bucket.operationsByAccount.get(account.id);
      const balance = previousBalance + calculateBalance(operationsByDate ?? []);
      const ratedBalance = findRateFn(account.currency) * balance;
      acc[account.id] = {
        balance,
        ratedBalance: ratedBalance < 0 ? 0 : ratedBalance,
      };
      return acc;
    }, {});

    items.push({
      date: bucket.date.toDate(),
      accountBalance,
      sum: Object.values(accountBalance).reduce((sum, { ratedBalance }) => sum + ratedBalance, 0),
    });
  });

  return items;
}
