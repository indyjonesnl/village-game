import type { World } from './types';

/** 20 steps per second; a day lasts ten real minutes. */
export const STEPS_PER_SECOND = 20;
export const HOUR = 500;
export const DAY = 24 * HOUR;
export const MORNING = 6 * HOUR;

export function advanceClock(world: World): { morning: boolean } {
  world.tick++;
  world.clock++;
  if (world.clock >= DAY) {
    world.clock = 0;
    world.day++;
  }
  return { morning: world.clock === MORNING };
}

/** Fish and insects keep to these hours. */
export const dayOrNight = (world: World): 'day' | 'night' => (world.clock >= 6 * HOUR && world.clock < 19 * HOUR ? 'day' : 'night');

/** Festivals go on in the evening, so nobody sleeps through one by day. */
export const EVENING = 18 * HOUR;

/** Steps until the next 06:00; always at least one. */
export function stepsUntilMorning(world: World): number {
  return world.clock < MORNING ? MORNING - world.clock : DAY - world.clock + MORNING;
}
