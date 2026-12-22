import type { Slice } from './RingChart.svelte';

// Geometry uses fractions of a revolution, independent of the two months' totals.
export function ringShares(items: Slice[]) {
  const total = items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  return items.filter((item) => item.value > 0).map((item) => ({ ...item, value: item.value / total }));
}

export function ringTransition(from: Slice[], to: Slice[]) {
  const positions = new Map(from.map((item, index) => [item.id, index]));
  const steps: { item: Slice; start: number; end: number }[] = [];
  const moved = new Set<string>();
  let cursor = 0;
  function exitUntil(index: number) {
    while (cursor < index) {
      const item = from[cursor++];
      steps.push({ item, start: item.value, end: 0 });
    }
  }

  // Keep the circular order of shared slices. A slice that crosses another
  // shrinks in its old slot before growing in the new one.
  for (const item of to) {
    const index = positions.get(item.id);
    if (index === undefined || index < cursor) {
      if (index !== undefined) moved.add(item.id);
      steps.push({ item, start: 0, end: item.value });
    } else {
      exitUntil(index);
      steps.push({ item, start: from[cursor++].value, end: item.value });
    }
  }
  exitUntil(from.length);

  const coverage = from.reduce((sum, item) => sum + item.value, 0);
  return (progress: number) => {
    if (progress === 0) return from;
    if (progress === 1) return to;
    const result: Slice[] = [];
    let sum = 0;
    for (const { item, start, end } of steps) {
      let t = progress;
      if (moved.has(item.id)) t = start ? Math.min(1, 2 * t) : Math.max(0, 2 * t - 1);
      const value = start + (end - start) * t;
      if (value <= 0) continue;
      result.push({ ...item, value });
      sum += value;
    }
    // A missing month leaves an empty track. A rapid second click may
    // interrupt that sweep while only part of the track is filled.
    const filled = coverage + (Number(to.length > 0) - coverage) * progress;
    for (const item of result) item.value *= filled / sum;
    return result;
  };
}
