import { expect, test } from 'vitest';
import { QualityControl } from './quality';

const run = (q: QualityControl, frameMs: number, seconds: number) => {
  let changes = 0;
  for (let t = 0; t < seconds * 1000; t += frameMs) if (q.record(frameMs)) changes++;
  return changes;
};

test('a fast computer keeps the best picture', () => {
  const q = new QualityControl();
  expect(run(q, 8, 120)).toBe(0);
  expect(q.level).toBe(2);
});

test('slow frames lower the picture one step at a time', () => {
  const q = new QualityControl();
  run(q, 30, 1.5);
  expect(q.level).toBe(2);
  run(q, 30, 1);
  expect(q.level).toBe(1);
  run(q, 30, 2.5);
  expect(q.level).toBe(0);
  expect(run(q, 30, 60)).toBe(0);
});

test('60 frames a second is good enough to leave alone', () => {
  const q = new QualityControl();
  expect(run(q, 16.7, 120)).toBe(0);
});

test('it climbs back once, not again and again', () => {
  const q = new QualityControl();
  run(q, 30, 2.5);
  run(q, 8, 19);
  expect(q.level).toBe(1);
  run(q, 8, 2);
  expect(q.level).toBe(2);
  run(q, 30, 2.5);
  run(q, 8, 100);
  expect(q.level).toBe(1);
});

test('one long hiccup, such as a closed laptop, does not count', () => {
  const q = new QualityControl();
  for (let i = 0; i < 20; i++) {
    q.record(5000);
    run(q, 10, 1);
  }
  expect(q.level).toBe(2);
});
