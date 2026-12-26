import type { Slice } from './RingChart.svelte';

export const minIconAngle = 0.34;
export type RingShare = Slice & { iconOpacity: number };

// Geometry uses fractions of a revolution, independent of the two months' totals.
export function ringShares(items: Slice[]): RingShare[] {
  const total = items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  return items
    .filter((item) => item.value > 0)
    .map((item) => {
      const value = item.value / total;
      return { ...item, value, iconOpacity: Number(value * Math.PI * 2 > minIconAngle) };
    });
}

export function ringTransition(from: RingShare[], to: RingShare[]) {
  // Align the largest possible shared area in circular order. A small category
  // moving up the ranking shouldn't displace all the categories it passes.
  const area = Array.from({ length: from.length + 1 }, () => new Float64Array(to.length + 1));
  for (let i = from.length - 1; i >= 0; i--) {
    for (let j = to.length - 1; j >= 0; j--) {
      const shared = from[i].id === to[j].id ? Math.min(from[i].value, to[j].value) : 0;
      area[i][j] = Math.max(area[i + 1][j], area[i][j + 1], shared + area[i + 1][j + 1]);
    }
  }

  const hidden = (item: RingShare) => ({ ...item, value: 0, iconOpacity: 0 });
  const steps: { start: RingShare; end: RingShare }[] = [];
  let i = 0;
  let j = 0;
  while (i < from.length || j < to.length) {
    if (i < from.length && area[i][j] === area[i + 1][j]) {
      const start = from[i++];
      steps.push({ start, end: hidden(start) });
    } else if (j < to.length && area[i][j] === area[i][j + 1]) {
      const end = to[j++];
      steps.push({ start: hidden(end), end });
    } else {
      steps.push({ start: from[i++], end: to[j++] });
    }
  }

  // Transfer a reordered category between its two positions at the same
  // rate. Their combined share stays linear, with no rescaling of neighbours.
  return (progress: number) => {
    if (progress === 0) return from;
    if (progress === 1) return to;
    // Fade between the actual endpoint icons. A small slice hidden at both
    // ends must never gain an icon, even when a transition is interrupted.
    const blend = (start: number, end: number) => start * (1 - progress) + end * progress;
    return steps.map(({ start, end }) => ({
      ...end,
      value: blend(start.value, end.value),
      iconOpacity: blend(start.iconOpacity, end.iconOpacity),
    }));
  };
}
