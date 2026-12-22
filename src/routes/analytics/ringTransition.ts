import type { Slice } from './RingChart.svelte';

// Geometry uses fractions of a revolution, independent of the two months' totals.
export function ringShares(items: Slice[]) {
  const total = items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  return items.filter((item) => item.value > 0).map((item) => ({ ...item, value: item.value / total }));
}

export function ringTransition(from: Slice[], to: Slice[]) {
  // Align the largest possible shared area in circular order. A small category
  // moving up the ranking shouldn't displace all the categories it passes.
  const area = Array.from({ length: from.length + 1 }, () => new Float64Array(to.length + 1));
  for (let i = from.length - 1; i >= 0; i--) {
    for (let j = to.length - 1; j >= 0; j--) {
      const shared = from[i].id === to[j].id ? Math.min(from[i].value, to[j].value) : 0;
      area[i][j] = Math.max(area[i + 1][j], area[i][j + 1], shared + area[i + 1][j + 1]);
    }
  }

  const steps: { item: Slice; start: number; end: number }[] = [];
  let i = 0;
  let j = 0;
  while (i < from.length || j < to.length) {
    if (i < from.length && area[i][j] === area[i + 1][j]) {
      const item = from[i++];
      steps.push({ item, start: item.value, end: 0 });
    } else if (j < to.length && area[i][j] === area[i][j + 1]) {
      const item = to[j++];
      steps.push({ item, start: 0, end: item.value });
    } else {
      const item = to[j++];
      steps.push({ item, start: from[i++].value, end: item.value });
    }
  }

  // Transfer a reordered category between its two positions at the same
  // rate. Their combined share stays linear, with no rescaling of neighbours.
  return (progress: number) => {
    if (progress === 0) return from;
    if (progress === 1) return to;
    return steps.map(({ item, start, end }) => ({ ...item, value: start * (1 - progress) + end * progress }));
  };
}
