import dayjs from 'dayjs';
import type { TransactionViewModel } from '#lib/data/interfaces.js';
import { personalAmount } from '#lib/debts/calculations.js';
import { isBalanceHidden, type LocalBalanceVisibility } from '#lib/utils/isBalanceHidden.js';
import { bucketUnit, buckets, type Period } from '../period';

export function incomeSeries(
  operations: TransactionViewModel[],
  period: Period,
  rate: (currency: string) => number,
  visibility: LocalBalanceVisibility,
) {
  const unit = bucketUnit(period);
  const series = buckets(period, unit).map((date) => ({ date, income: 0, expenses: 0, hidden: false }));
  for (const operation of operations) {
    if (operation.excludeFromAnalysis || operation.category.system || operation.linkedTransactionId) continue;
    const date = dayjs(operation.date);
    if (!date.isValid() || date.isBefore(period.start) || date.isAfter(period.end)) continue;
    const item = series[date.startOf(unit).diff(series[0].date, unit)];
    const amount = personalAmount(operation) * rate(operation.account.currency);
    if (operation.category.type === 'IN') item.income += amount;
    else item.expenses += amount;
    item.hidden ||= isBalanceHidden(null, operation.account, visibility);
  }
  return series;
}

export const gain = '#16a34a';
export const loss = '#dc3545';
export const netColor = (value: number) => (value > 0 ? gain : value < 0 ? loss : '#888888');
