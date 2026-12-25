import { GOLDEN_FIND, SEA_IDS } from '../data/finds';
import { CHESTS, FRUITS_PER_PALM, ISLAND_GATE, ISLAND_OBSTACLES, ISLAND_PALMS, LAGOON, LAND, LIGHT, MAX_CORALS, REEF_ENTRANCE, REEF_GROUND, REEF_OBSTACLES, SEA, SHAKES } from '../data/island';
import type { Point } from '../data/layout';
import { addFind, type Found, pickFind } from './beach';
import { type Area, freeIn } from './movement';
import { regionOf } from './regions';
import { packOf } from './packs';
import { nextRandom } from './rng';
import type { FruitId, Pack, Player, SeaId, Slot, World } from './types';

export const islandOpen = (world: World): boolean => world.ideas.includes('boat');

const clamp = (value: number, from: number, to: number) => Math.max(from, Math.min(value, to));
const near = (a: Point, b: Point, distance: number) => Math.hypot(a.x - b.x, a.z - b.z) < distance;

/** The nearest point of the land without its round edge. */
const core = (x: number, z: number): Point => ({ x: clamp(x, LAND.x0 + LAND.corner, LAND.x1 - LAND.corner), z: clamp(z, LAND.z0 + LAND.corner, LAND.z1 - LAND.corner) });

export const ISLAND: Area = {
  obstacles: ISLAND_OBSTACLES,
  keepIn(x, z, radius) {
    const from = core(x, z);
    const distance = Math.hypot(x - from.x, z - from.z);
    const reach = LAND.corner - radius;
    return distance <= reach ? { x, z } : { x: from.x + ((x - from.x) / distance) * reach, z: from.z + ((z - from.z) / distance) * reach };
  },
};
export const REEF: Area = {
  obstacles: REEF_OBSTACLES,
  keepIn: (x, z, radius) => ({ x: clamp(x, REEF_GROUND.x0 + radius, REEF_GROUND.x1 - radius), z: clamp(z, REEF_GROUND.z0 + radius, REEF_GROUND.z1 - radius) }),
};

export const inLagoon = (x: number, z: number): boolean => near({ x, z }, LAGOON, LAGOON.r);
/** Water to fish in: around the island, and the lagoon. */
export function aroundIsland(x: number, z: number): boolean {
  const from = core(x, z);
  return Math.hypot(x - from.x, z - from.z) > LAND.corner + 0.5 || near({ x, z }, LAGOON, LAGOON.r - 0.4);
}

/** Whether things can stand here: dry land, away from the boat, the lagoon and the palms. */
export const isIsle = (x: number, z: number): boolean =>
  freeIn(ISLAND, x, z, 0.8) && !near({ x, z }, LAGOON, LAGOON.r + 0.9) && !near({ x, z }, ISLAND_GATE, 2.6) && ISLAND_PALMS.every((palm) => !near({ x, z }, palm, 1.5));

const findIn = (world: World, from: (typeof SEA)[SeaId]['from']): SeaId => pickFind(world, SEA_IDS.filter((id) => SEA[id].from === from), (id) => SEA[id].sellPrice);

/** Fruit in every palm, something in every clam and chest, and new corals until there are enough. */
export function islandMorning(world: World): void {
  if (!islandOpen(world)) return;
  world.palms = ISLAND_PALMS.map(() => SHAKES);
  world.chests = CHESTS.map(() => true);
  for (let tries = 0; tries < 80 && world.corals.length < MAX_CORALS; tries++) {
    const at = { x: REEF_GROUND.x0 + 1 + nextRandom(world) * (REEF_GROUND.x1 - REEF_GROUND.x0 - 2), z: REEF_GROUND.z0 + 1 + nextRandom(world) * (REEF_GROUND.z1 - REEF_GROUND.z0 - 2) };
    if (!freeIn(REEF, at.x, at.z, 0.6) || near(at, LIGHT, 3.2) || world.corals.some((c) => near(c, at, 2.5))) continue;
    const id = findIn(world, 'reef');
    world.corals.push({ id, golden: world.found.includes(id) && nextRandom(world) < GOLDEN_FIND.shell, ...at });
  }
}

/** Whoever walks into the lagoon goes under. There is no hurry to come up again. */
export function dive(player: Player): { type: 'travelled'; slot: Slot; to: 'reef' }[] {
  if (regionOf(player.x) !== 'island' || !near(player, LAGOON, LAGOON.r - 0.5)) return [];
  Object.assign(player, REEF_ENTRANCE, { facing: Math.PI, hopTicks: 0 });
  return [{ type: 'travelled', slot: player.slot, to: 'reef' }];
}

/** Picks up the corals that players swim over. */
export function collectCorals(world: World): (Found & Point & { slot: Slot })[] {
  const found: (Found & Point & { slot: Slot })[] = [];
  world.corals = world.corals.filter(({ id, golden, x, z }) => {
    const player = world.players.find((p) => near(p, { x, z }, 0.9));
    if (player) found.push({ slot: player.slot, ...addFind(world, packOf(world, player), id, golden), x, z });
    return !player;
  });
  return found;
}

/** Opens a clam or the chest, which then stays empty until the morning. */
export function openChest(world: World, pack: Pack, chest: number): Found {
  world.chests[chest] = false;
  return addFind(world, pack, findIn(world, CHESTS[chest]!.kind), nextRandom(world) < GOLDEN_FIND.rock);
}

/** Shakes a palm. Returns the fruit when it comes down. */
export function shake(world: World, pack: Pack, palm: number): FruitId | null {
  if (!world.palms[palm] || --world.palms[palm]! > 0) return null;
  const { fruit } = ISLAND_PALMS[palm]!;
  pack.basket[fruit].normal += FRUITS_PER_PALM;
  return fruit;
}
