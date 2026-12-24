import { SEASON_DAYS, SHOWER } from '../data/seasons';
import { WET_TICKS } from './farming';
import { nextRandom } from './rng';
import { seasonDay, seasonOf } from './seasons';
import { HOUR } from './time';
import type { World } from './types';

export const SHOWER_TICKS = SHOWER.hours * HOUR;

/** Now and then a spring shower waters everything. Returns whether one starts. */
export function weather(world: World): boolean {
  let starts = false;
  const hour = world.clock / HOUR;
  if (world.rain === 0 && Number.isInteger(hour) && hour >= SHOWER.from && hour <= SHOWER.to && seasonOf(world) === 'spring' && seasonDay(world) > 0 && seasonDay(world) < SEASON_DAYS - 1) {
    starts = nextRandom(world) < SHOWER.chance;
    if (starts) world.rain = SHOWER_TICKS;
  }
  if (world.rain === 0) return false;
  world.rain--;
  for (const tile of world.tiles) tile.wetTicks = WET_TICKS;
  for (const flower of world.flowers) flower.wet = true;
  return starts;
}
