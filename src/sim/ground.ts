import { INTERIOR_X } from '../data/interiors';
import { DECORATIONS } from '../data/decorations';
import { ANIMAL_STORE, BAKERY, BOUND, FLOWER_SHOP, HOUSES, LAMPS, MUSEUM, PATH_WIDTH, pathDistance, PLACES, type Point, SCHOOL, SHOP, TILE, tileCenter, WORKSHOP } from '../data/layout';
import { isSand } from './beach';
import { isMeadow } from './farms';
import { isClearing } from './forest';
import { isIsle } from './island';
import { isFree } from './movement';
import { isSlope } from './mountains';
import { isBeach, isForest, regionOf } from './regions';
import { isValley } from './snow';
import type { Decoration, Flower, World } from './types';
import { FIELD_IDEAS, fieldFor } from './world';

const LARGEST_FIELD = fieldFor(FIELD_IDEAS).map(tileCenter);
/** Doors, counters and everything else that children walk up to. */
const KEEP_CLEAR: Point[] = [
  ...Object.values(PLACES),
  ...HOUSES.map(({ x, z, d }) => ({ x, z: z + d / 2 + 0.8 })),
  ...[SHOP, ANIMAL_STORE, BAKERY, MUSEUM, FLOWER_SHOP, SCHOOL, WORKSHOP].flatMap(({ x, z, w, d }) => [-w / 3, w / 3].map((side) => ({ x: x + side, z: z + d / 2 + 0.8 }))),
];

const grass = new Map<string, boolean>();
/** Whether anything may ever be placed here. The village itself never changes, so answers are kept. */
export function isGrass(gx: number, gz: number): boolean {
  if (isBeach(gx)) return isSand(gx, gz);
  if (isForest(gx)) return isClearing(gx, gz);
  if (regionOf(gx) === 'mountains') return isSlope(gx, gz);
  if (regionOf(gx) === 'snow') return isValley(gx, gz);
  if (regionOf(gx) === 'island') return isIsle(gx, gz);
  if (regionOf(gx) === 'farms') return isMeadow(gx, gz);
  // The floor of the cave is rock, the hill is for sledges, and nothing stands under water.
  if (gx > INTERIOR_X.museum || ['cave', 'sledge', 'reef'].includes(regionOf(gx))) return false;
  const key = `${gx},${gz}`;
  let answer = grass.get(key);
  if (answer === undefined) {
    answer =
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

export const flowerAt = (world: World, gx: number, gz: number): Flower | undefined => world.flowers.find((f) => f.gx === gx && f.gz === gz);

/** Half the width and depth of a piece as it stands. */
export function halfSize({ kind, turn }: Pick<Decoration, 'kind' | 'turn'>): [number, number] {
  const [w, d] = DECORATIONS[kind].half;
  return turn % 2 ? [d, w] : [w, d];
}

/** Whether a point is on a piece, or within `margin` of it. */
export function covers(deco: Decoration, x: number, z: number, margin = 0): boolean {
  const [w, d] = halfSize(deco);
  return Math.abs(deco.gx - x) < w + margin && Math.abs(deco.gz - z) < d + margin;
}

/** Whether a solid piece is in the way here. */
export const solidAt = (world: World, x: number, z: number, margin: number): boolean =>
  world.decorations.some((deco) => DECORATIONS[deco.kind].solid && covers(deco, x, z, margin));
