import type { World } from './types';

/** Mulberry32. The state lives in the world, so a saved village continues identically. */
export function nextRandom(world: Pick<World, 'rng'>): number {
  world.rng = (world.rng + 0x6d2b79f5) >>> 0;
  let t = world.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
