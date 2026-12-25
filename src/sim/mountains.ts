import { FOSSIL_IDS, GEM_IDS, GOLDEN_FIND, TREASURES } from '../data/finds';
import type { Point } from '../data/layout';
import { CABLE_BASE, CARTS, CAVE_MOUTH, CAVE_OBSTACLES, HALLS, MOUNTAIN_GATE, ORES, SLOPE, SLOPE_OBSTACLES, TAPS, TREASURE } from '../data/mountains';
import { addFind, type Found, pickFind } from './beach';
import { type Area, freeIn } from './movement';
import { nextRandom } from './rng';
import type { Pack, World } from './types';

export const mountainOpen = (world: World): boolean => world.ideas.includes('mountainPath');
export const hallOpen = (world: World, hall: number): boolean => !!HALLS[hall] && world.ideas.includes(HALLS[hall].idea);
/** The first rocks are on the slope, the others in the halls. */
const oreOpen = (world: World, hall: number): boolean => (hall === 0 ? mountainOpen(world) : hallOpen(world, hall - 1));

const clamp = (value: number, from: number, to: number) => Math.max(from, Math.min(value, to));
export const MOUNTAINS: Area = {
  obstacles: SLOPE_OBSTACLES,
  keepIn: (x, z, radius) => ({ x: clamp(x, SLOPE.x0 + radius, SLOPE.x1 - radius), z: clamp(z, SLOPE.z0 + radius, SLOPE.z1 - radius) }),
};

/** The hall that a place belongs to. */
export function hallAt(x: number): number {
  const distances = HALLS.map(({ middle }) => Math.abs(middle - x));
  return distances.indexOf(Math.min(...distances));
}

export const CAVE: Area = {
  obstacles: CAVE_OBSTACLES,
  keepIn(x, z, radius) {
    const { x0, x1, z0, z1 } = HALLS[hallAt(x)]!;
    return { x: clamp(x, x0 + radius, x1 - radius), z: clamp(z, z0 + radius, z1 - radius) };
  },
};

/** Whether things can stand here: open ground, away from the gate, the cave and the rocks. */
export const isSlope = (x: number, z: number): boolean =>
  freeIn(MOUNTAINS, x, z, 0.45) &&
  [MOUNTAIN_GATE, CAVE_MOUTH, CABLE_BASE].every((door) => Math.hypot(x - door.x, z - door.z) > 2.6) &&
  ORES.every((ore) => Math.hypot(x - ore.x, z - ore.z) > 1.9);

/** All rocks that children can reach glitter again. */
export function rocksMorning(world: World): void {
  world.rocks = ORES.map(({ hall }) => (oreOpen(world, hall) ? TAPS : 0));
}

/** A new place starts with rocks that nobody has touched; the others stay as they are. */
export function openRocks(world: World): void {
  ORES.forEach(({ hall }, i) => {
    const idea = hall === 0 ? 'mountainPath' : HALLS[hall - 1]!.idea;
    if (idea === world.ideas.at(-1)) world.rocks[i] = TAPS;
  });
}

/** One tap with the pickaxe. The last one gives a stone, and sometimes something for the museum. */
export function tap(world: World, pack: Pack, rock: number): { stone: boolean; found: Found | null } {
  if (!world.rocks[rock] || --world.rocks[rock]! > 0) return { stone: false, found: null };
  pack.basket.stone.normal++;
  world.deeds.materials++;
  const lucky = nextRandom(world) < TREASURE.chance;
  if (!lucky && world.dull < TREASURE.patience) {
    world.dull++;
    return { stone: true, found: null };
  }
  world.dull = 0;
  const { hall } = ORES[rock]!;
  const kind = pickFind(world, [...GEM_IDS, ...FOSSIL_IDS].filter((id) => TREASURES[id].halls.includes(hall)), (id) => TREASURES[id].sellPrice);
  return { stone: true, found: addFind(world, pack, kind, nextRandom(world) < GOLDEN_FIND.rock) };
}

/** Whether the mine cart has somewhere to go. */
export const cartRuns = (world: World): boolean => HALLS.filter((_, i) => hallOpen(world, i)).length > 1;

/** Beside the cart in the next open hall. */
export function rideFrom(world: World, hall: number): Point {
  const next = HALLS.map((_, i) => (hall + i + 1) % HALLS.length).find((i) => hallOpen(world, i))!;
  return { x: CARTS[next]!.x, z: CARTS[next]!.z + 1.3 };
}
