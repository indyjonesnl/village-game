import type { FruitId, SeaId } from '../sim/types';
import type { Obstacle, Point } from './layout';

/** The island lies to the left of the sledge run on the same map, and the reef in its lagoon to the left of that. */
export const ISLAND_X = -700;
export const REEF_X = -800;

/** Dry land: a rectangle with round corners. */
export const LAND = { x0: -758, x1: -732, z0: -13, z1: 10, corner: 5 };
/** The boat ties up at the jetty of the beach, and here. */
export const BEACH_BOAT: Point = { x: -94.2, z: -8 };
export const ISLAND_GATE: Point = { x: -745, z: 9.8 };
export const ISLAND_ENTRANCE: Point = { x: ISLAND_GATE.x, z: ISLAND_GATE.z - 1.8 };

/** Whoever walks in here dives down to the reef. */
export const LAGOON = { x: -749, z: -5, r: 3.6 };
/** Beside the lagoon, where swimmers come out. */
export const LAGOON_SIDE: Point = { x: LAGOON.x, z: LAGOON.z + LAGOON.r + 1.3 };

/** Palms with fruit. Saved villages rely on their order. */
export const ISLAND_PALMS: (Point & { fruit: FruitId })[] = [
  { x: -755, z: 5.5, fruit: 'coconut' },
  { x: -755.5, z: -3, fruit: 'banana' },
  { x: -736.5, z: -8, fruit: 'coconut' },
  { x: -735, z: 4, fruit: 'banana' },
];
/** This many shakes bring down the fruit, once a day for each palm. */
export const SHAKES = 2;
export const FRUITS_PER_PALM = 2;
export const FRUIT: Record<FruitId, { sellPrice: number }> = { coconut: { sellPrice: 20 }, banana: { sellPrice: 16 } };
export const FRUIT_IDS = Object.keys(FRUIT) as FruitId[];
export const ISLAND_ROCKS: (Point & { r: number })[] = [{ x: -741, z: -11, r: 0.9 }, { x: -752.5, z: -11.2, r: 0.8 }];
export const ISLAND_OBSTACLES: Obstacle[] = [
  ...ISLAND_PALMS.map(({ x, z }) => ({ kind: 'circle' as const, x, z, r: 0.35 })),
  ...ISLAND_ROCKS.map((rock) => ({ kind: 'circle' as const, ...rock })),
];

export const REEF_GROUND = { x0: -866, x1: -834, z0: -12, z1: 10 };
/** The beam of sunlight that leads back up. */
export const LIGHT: Point = { x: -850, z: 8.2 };
export const REEF_ENTRANCE: Point = { x: LIGHT.x, z: LIGHT.z - 2.2 };
export const WRECK = { x: -841, z: -8.6, w: 8, d: 3.2 };
/** Clams with a pearl and the chest beside the wreck. Saved villages rely on their order. */
export const CHESTS: (Point & { kind: 'clam' | 'chest' })[] = [
  { kind: 'clam', x: -861, z: -6 },
  { kind: 'clam', x: -857.5, z: 6 },
  { kind: 'chest', x: -841, z: -6 },
];
export const REEF_ROCKS: (Point & { r: number })[] = [{ x: -853, z: -9, r: 1.2 }, { x: -837, z: 3, r: 1.1 }, { x: -863.5, z: 1.5, r: 1 }];
export const REEF_OBSTACLES: Obstacle[] = [
  { kind: 'box', ...WRECK },
  ...CHESTS.map(({ x, z }) => ({ kind: 'circle' as const, x, z, r: 0.5 })),
  ...REEF_ROCKS.map((rock) => ({ kind: 'circle' as const, ...rock })),
];

/** What the sea hides: corals lie about, the rest waits in clams or in the chest. */
export const SEA: Record<SeaId, { sellPrice: number; from: 'reef' | 'clam' | 'chest'; color: string }> = {
  branchCoral: { sellPrice: 16, from: 'reef', color: '#ff6f61' },
  fanCoral: { sellPrice: 22, from: 'reef', color: '#b66fe0' },
  brainCoral: { sellPrice: 30, from: 'reef', color: '#ffb84d' },
  pearl: { sellPrice: 34, from: 'clam', color: '#fff4ee' },
  blackPearl: { sellPrice: 70, from: 'clam', color: '#4a4560' },
  oldCoin: { sellPrice: 26, from: 'chest', color: '#ffc93c' },
  compass: { sellPrice: 44, from: 'chest', color: '#c98a4b' },
  seaCrown: { sellPrice: 90, from: 'chest', color: '#4cc9f0' },
};
export const MAX_CORALS = 5;
