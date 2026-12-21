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

// Keep a grid line for every month, even when only some labels fit.
// Chart.js skips the whole tick for null, but only the label for an empty string.
export function calendarTicks(period: Period, unit: 'day' | 'month' | 'year') {
  const first = period.start.startOf(unit);
  const months = period.end.startOf('month').diff(first.startOf('month'), 'month') + 1;
  if (unit === 'year' || months > 36 || (unit === 'day' && period.end.diff(first, 'day') < 31)) {
    return { maxTicksLimit: 7, maxRotation: 40 };
  }
  const stride = Math.ceil(months / 12);
  return {
    autoSkip: false,
    minRotation: months > 7 ? 55 : 0,
    maxRotation: 55,
    callback(value: number | string) {
      const date = first.add(Number(value), unit);
      if (date.date() !== 1) return null;
      if (date.month() % stride !== 0) return '';
      return date.format(months > 12 || (date.year() !== first.year() && date.month() === 0) ? 'MMM YY' : 'MMM');
    },
  };
}
