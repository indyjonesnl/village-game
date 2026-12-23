import { expect, test } from 'vitest';
import { FixedLoop } from './loop';

function setup() {
  const seen = { steps: 0, draws: 0 };
  const loop = new FixedLoop(() => seen.steps++, () => seen.draws++);
  loop.frame(1000);
  return { loop, seen };
}

test('100 ms gives 2 steps', () => {
  const { loop, seen } = setup();
  loop.frame(1100);
  expect(seen).toEqual({ steps: 2, draws: 2 });
});

test('short frames add up', () => {
  const { loop, seen } = setup();
  for (let t = 1010; t <= 2000; t += 10) loop.frame(t);
  expect(seen.steps).toBe(20);
});

test('hours of sleep give at most 5 steps, once', () => {
  const { loop, seen } = setup();
  loop.frame(1000 + 3 * 3_600_000);
  expect(seen.steps).toBe(5);
  loop.frame(1000 + 3 * 3_600_000 + 16);
  expect(seen.steps).toBe(5);
});

test('paused means no steps, and no burst afterwards', () => {
  const { loop, seen } = setup();
  loop.paused = true;
  for (let t = 1100; t < 9000; t += 100) loop.frame(t);
  expect(seen.steps).toBe(0);
  expect(seen.draws).toBeGreaterThan(10);
  loop.paused = false;
  loop.frame(9050);
  expect(seen.steps).toBeLessThanOrEqual(3);
});
