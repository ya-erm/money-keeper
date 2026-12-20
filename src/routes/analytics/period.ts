import dayjs, { type Dayjs } from 'dayjs';

export type Period = { start: Dayjs; end: Dayjs; months?: number };
export function preset(months: number, today = dayjs(), throughToday = false): Period {
  return {
    start: today.startOf('month').subtract(months - 1, 'month'),
    end: throughToday ? today.endOf('day') : today.endOf('month'),
    months,
  };
}

export function bucketUnit(period: Period, balance = false): 'year' | 'month' | 'day' {
  const days = period.end.diff(period.start, 'day');
  if (days > 36525) return 'year';
  if (balance ? days < 1096 : days < 62) return 'day';
  return 'month';
}
export function buckets(period: Period, unit: 'day' | 'month' | 'year') {
  const first = period.start.startOf(unit);
  return Array.from({ length: period.end.startOf(unit).diff(first, unit) + 1 }, (_, i) => first.add(i, unit));
}
