import { MAX_FENCES } from '../data/animals';
import { ANIMAL_STORE, BOUND, HOUSES, LAMPS, PATH_WIDTH, pathDistance, PLACES, type Point, SHOP, TILE, tileCenter } from '../data/layout';
import { isFree } from './movement';
import type { Player, World } from './types';
import { FIELD_IDEAS, fieldFor } from './world';

const LARGEST_FIELD = fieldFor(FIELD_IDEAS).map(tileCenter);
/** Doors, counters and everything else that children walk up to. */
const KEEP_CLEAR: Point[] = [
  ...Object.values(PLACES),
  ...HOUSES.map(({ x, z, d }) => ({ x, z: z + d / 2 + 0.8 })),
  ...[SHOP, ANIMAL_STORE].flatMap(({ x, z, w, d }) => [-w / 3, w / 3].map((side) => ({ x: x + side, z: z + d / 2 + 0.8 }))),
];

const grass = new Map<string, boolean>();
/** Whether a fence may ever stand here. The village itself never changes, so answers are kept. */
function isGrass(gx: number, gz: number): boolean {
  const key = `${gx},${gz}`;
  let answer = grass.get(key);
  if (answer === undefined) {
    answer =
      Number.isInteger(gx) &&
      Number.isInteger(gz) &&
      Math.max(Math.abs(gx), Math.abs(gz)) < BOUND &&
      isFree(gx, gz, 0.45) &&
      pathDistance(gx, gz) > PATH_WIDTH / 2 + 0.35 &&
      LARGEST_FIELD.every((c) => Math.max(Math.abs(c.x - gx), Math.abs(c.z - gz)) > TILE / 2 + 0.4) &&
      KEEP_CLEAR.every((c) => Math.hypot(c.x - gx, c.z - gz) > 1.3) &&
      LAMPS.every(([x, z]) => Math.hypot(x - gx, z - gz) > 0.6);
    grass.set(key, answer);
  }
  return answer;
}

export const fenceAt = (world: World, gx: number, gz: number): boolean => world.fences.some((f) => f.gx === gx && f.gz === gz);

/** Whether a new piece fits here: free grass, and no animal in the way. */
export const canFence = (world: World, gx: number, gz: number): boolean =>
  world.fences.length < MAX_FENCES &&
  isGrass(gx, gz) &&
  !fenceAt(world, gx, gz) &&
  world.animals.every((a) => a.follow !== null || Math.max(Math.abs(a.x - gx), Math.abs(a.z - gz)) > 0.8);

/** The square in front of a player. */
export const cellAhead = (player: Player): { gx: number; gz: number } => ({
  gx: Math.round(player.x + Math.sin(player.facing) * 1.1) + 0,
  gz: Math.round(player.z + Math.cos(player.facing) * 1.1) + 0,
});

export function placeFence(world: World, player: Player, gx: number, gz: number): boolean {
  if (world.fencePieces < 1 || !canFence(world, gx, gz)) return false;
  world.fencePieces--;
  world.fences.push({ gx, gz });
  player.fenceCell = `${gx},${gz}`;
  return true;
}

export function pickFence(world: World, player: Player, gx: number, gz: number): void {
  world.fences = world.fences.filter((f) => f.gx !== gx || f.gz !== gz);
  world.fencePieces++;
  player.fenceCell = `${gx},${gz}`;
}
