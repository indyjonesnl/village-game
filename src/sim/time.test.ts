import { expect, test } from 'vitest';
import { advanceClock, DAY, HOUR, MORNING, stepsUntilMorning } from './time';
import { createWorld } from './world';

test('a day is 12000 steps and rolls over', () => {
  const w = createWorld(1);
  for (let i = 0; i < DAY; i++) advanceClock(w);
  expect([w.day, w.clock]).toEqual([2, 8 * HOUR]);
  expect(DAY).toBe(12000);
});

test('morning fires once per day', () => {
  const w = createWorld(1);
  let mornings = 0;
  for (let i = 0; i < DAY; i++) if (advanceClock(w).morning) mornings++;
  expect(mornings).toBe(1);
});

test('stepsUntilMorning lands exactly on 06:00', () => {
  const w = createWorld(1);
  const steps = stepsUntilMorning(w);
  for (let i = 0; i < steps - 1; i++) expect(advanceClock(w).morning).toBe(false);
  expect(advanceClock(w).morning).toBe(true);
  expect(w.clock).toBe(MORNING);
});

test('at exactly 06:00 the next morning is a full day away', () => {
  const w = createWorld(1);
  w.clock = MORNING;
  expect(stepsUntilMorning(w)).toBe(DAY);
});

test('world survives JSON', () => {
  const w = createWorld(1);
  expect(JSON.parse(JSON.stringify(w))).toEqual(w);
});
