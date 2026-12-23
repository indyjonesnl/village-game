import { expect, test } from 'vitest';
import { HOUR } from '../sim/time';
import { daylight } from './daylight';
import { viewports } from './views';

test('one player gets the whole screen', () => {
  expect(viewports(1, 1921, 1080)).toEqual([{ x: 0, y: 0, width: 1921, height: 1080 }]);
});

test('two views neither overlap nor leave a gap, even at odd widths', () => {
  for (const width of [1920, 1921, 1367]) {
    const [left, right] = viewports(2, width, 1080);
    expect(left!.x).toBe(0);
    expect(right!.x).toBe(left!.width);
    expect(left!.width + right!.width).toBe(width);
    expect(Math.abs(left!.width - right!.width)).toBeLessThanOrEqual(1);
  }
});

test('lamps burn from 19:00 to 06:00', () => {
  const lit = (hour: number) => daylight(hour * HOUR).lamps;
  expect([5.9, 6, 12, 18.9, 19, 23, 0].map(lit)).toEqual([true, false, false, false, true, true, true]);
});

test('night is dark but never too dark to play, and light changes gently', () => {
  let before = daylight(0).strength;
  for (let clock = 0; clock <= 24 * HOUR; clock += 50) {
    const { strength } = daylight(clock % (24 * HOUR));
    expect(strength).toBeGreaterThanOrEqual(0.35);
    expect(Math.abs(strength - before)).toBeLessThan(0.05);
    before = strength;
  }
  expect(daylight(12 * HOUR).strength).toBe(1);
});
