import { expect, it } from 'vitest';
import { ringShares, ringTransition } from './ringTransition';

const shares = (values: Record<string, number>) =>
  ringShares(Object.entries(values).map(([id, value]) => ({ id, value, name: id, color: '#123456', hidden: false })));

it('interpolates shares rather than amounts and keeps the track filled across rank changes', () => {
  const before = shares({ a: 300, b: 200, c: 100 });
  const after = shares({ b: 5, a: 3, d: 2 });
  const render = ringTransition(before, after);
  expect(render(0)).toEqual(before);
  expect(render(1)).toEqual(after);
  for (const t of [0.1, 0.49, 0.5, 0.51, 0.9]) {
    const slices = render(t);
    expect(new Set(slices.map((item) => item.id)).size).toBe(slices.length);
    expect(slices.reduce((sum, item) => sum + item.value, 0)).toBeCloseTo(1);
    expect(slices.every((item) => item.value > 0)).toBe(true);
  }
  expect(ringTransition(shares({ a: 10 }), shares({ a: 100, b: 100 }))(0.5).map((item) => item.value)).toEqual([
    0.75, 0.25,
  ]);
});

it('can reverse a partially drawn empty month without snapping back to a full circle', () => {
  const before = shares({ a: 200, b: 200 });
  const partial = ringTransition(before, [])(0.5);
  expect(partial.map((item) => item.value)).toEqual([0.25, 0.25]);
  const reverse = ringTransition(partial, before);
  expect(reverse(0)).toEqual(partial);
  expect(reverse(1)).toEqual(before);
  expect(ringTransition([], [])(0.5)).toEqual([]);
});
