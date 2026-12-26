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
  if (unit === 'year') return { maxTicksLimit: 5, maxRotation: 0, align: 'inner' as const };
  if (months > 12) {
    // Anchor the edge labels inside the plot. A partial first month has no day-one tick.
    const start = first.date() === 1 ? first : first.add(1, 'month').startOf('month');
    const last = period.end.startOf('month').diff(start, 'month');
    const gridStep = Math.ceil((last + 1) / 36);
    const labelStep = Math.ceil(last / (4 * gridStep)) * gridStep;
    return {
      autoSkip: false,
      align: 'inner' as const,
      maxRotation: 0,
      callback(value: number | string) {
        const date = first.add(Number(value), unit);
        if (date.date() !== 1) return null;
        const index = date.diff(start, 'month');
        if (index !== last && index % gridStep) return null;
        if (index !== last && (index % labelStep || last - index < last / 5)) return '';
        return [date.format('MMM'), date.format('YYYY')];
      },
    };
  }
  const lastDay = period.end.diff(first, 'day');
  if (unit === 'day' && lastDay < 31) {
    // Both endpoints stay visible. Round from each edge to leave room for inward-facing labels.
    const quarter = Math.round(lastDay / 4);
    const days = new Set([0, quarter, Math.round(lastDay / 2), lastDay - quarter, lastDay]);
    return {
      autoSkip: false,
      align: 'inner' as const,
      maxRotation: 0,
      callback(value: number | string) {
        const index = Number(value);
        return days.has(index) ? first.add(index, 'day').format('DD.MM') : null;
      },
    };
  }
  return {
    autoSkip: false,
    minRotation: months > 7 ? 55 : 0,
    maxRotation: 55,
    callback(value: number | string) {
      const date = first.add(Number(value), unit);
      if (date.date() !== 1) return null;
      return date.format(date.year() !== first.year() && date.month() === 0 ? 'MMM YY' : 'MMM');
    },
  };
}
