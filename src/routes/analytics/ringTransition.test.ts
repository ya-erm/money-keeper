import { expect, it } from 'vitest';
import { ringShares, ringTransition } from './ringTransition';

const shares = (values: Record<string, number>) =>
  ringShares(Object.entries(values).map(([id, value]) => ({ id, value, name: id, color: '#123456', hidden: false })));

function share(items: ReturnType<typeof shares>, id: string) {
  return items.reduce((sum, item) => sum + (item.id === id ? item.value : 0), 0);
}

it('interpolates shares rather than amounts and keeps the track filled across rank changes', () => {
  const before = shares({ a: 300, b: 200, c: 100 });
  const after = shares({ b: 5, a: 3, d: 2 });
  const render = ringTransition(before, after);
  expect(render(0)).toEqual(before);
  expect(render(1)).toEqual(after);
  for (const t of [0.1, 0.49, 0.5, 0.51, 0.9]) {
    const slices = render(t);
    for (const id of ['a', 'b', 'c', 'd']) {
      expect(share(slices, id)).toBeCloseTo(share(before, id) * (1 - t) + share(after, id) * t);
    }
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

it('keeps the leading sector between 24% and 32% as smaller categories cross, even on reversal', () => {
  const september = shares({
    home: 24,
    food: 13,
    health: 11,
    cafe: 10,
    shopping: 7,
    gifts: 7,
    car: 6,
    a: 6,
    b: 6,
    c: 5,
    d: 5,
  });
  const august = shares({ home: 32, food: 16, car: 14, cafe: 8, health: 7, shopping: 6, c: 5, b: 5, d: 4, a: 3 });
  const forward = ringTransition(september, august);
  const reverse = ringTransition(forward(0.5), september);
  for (let frame = 0; frame <= 60; frame++) {
    const t = frame / 60;
    expect(forward(t)[0].value).toBeCloseTo(0.24 + 0.08 * t);
    expect(reverse(t)[0].value).toBeCloseTo(0.28 - 0.04 * t);
    expect(share(reverse(t), 'car')).toBeCloseTo(0.1 - 0.04 * t);
  }
});

it('keeps undersized icons hidden throughout the transition, including reordered and new slices', () => {
  const before = shares({ home: 900, hobby: 51, services: 49 });
  const after = shares({ home: 847, services: 53, new: 52, hobby: 48 });
  const render = ringTransition(before, after);
  for (let frame = 0; frame <= 60; frame++) {
    for (const item of render(frame / 60)) {
      expect(item.iconOpacity).toBe(item.id === 'home' ? 1 : 0);
    }
  }
});

it('fades icons across the size threshold and reverses from the current opacity', () => {
  const before = shares({ home: 947, clothes: 53 });
  const after = shares({ home: 945, clothes: 55 });
  const render = ringTransition(before, after);
  expect(render(0)[1].iconOpacity).toBe(0);
  expect(render(0.5)[1].iconOpacity).toBe(0.5);
  expect(render(1)[1].iconOpacity).toBe(1);
  const reverse = ringTransition(render(0.5), before);
  expect(reverse(0.5)[1].iconOpacity).toBe(0.25);
  expect(reverse(1)[1].iconOpacity).toBe(0);
});
