import type { Tile } from '../sim/types';
import { BED, WARDROBE } from './house';

export interface Point {
  x: number;
  z: number;
}
export type Obstacle =
  | { kind: 'box'; x: number; z: number; w: number; d: number }
  | { kind: 'circle'; x: number; z: number; r: number };

/** The village is a square from -BOUND to BOUND, in metres. The camera looks towards -z. */
export const BOUND = 24;
export const TILE = 1.5;
/** The corner of the first field. Larger fields also grow to the left and towards the camera. */
export const FIELD_ORIGIN: Point = { x: -9, z: -2 };

export const tileCenter = (tile: Pick<Tile, 'gx' | 'gz'>): Point => ({
  x: FIELD_ORIGIN.x + (tile.gx + 0.5) * TILE,
  z: FIELD_ORIGIN.z + (tile.gz + 0.5) * TILE,
});

export type HouseId = 'players' | 'shopkeeper' | 'gardener' | 'child' | 'newcomer';
export const HOUSES: { id: HouseId; x: number; z: number; w: number; d: number }[] = [
  { id: 'players', x: -10, z: -9, w: 5, d: 4 },
  { id: 'shopkeeper', x: 13, z: -9, w: 4.5, d: 4 },
  { id: 'gardener', x: 14, z: 0, w: 4.5, d: 4 },
  { id: 'child', x: 13, z: 9, w: 4.5, d: 4 },
  { id: 'newcomer', x: 5, z: 10, w: 4.5, d: 4 },
];
export const SHOP = { x: 6, z: -8, w: 6, d: 4 };
/** Run by the newcomer, so it opens when that house is lived in. */
export const ANIMAL_STORE = { x: 5, z: -0.5, w: 5, d: 3 };
/** Run by the gardener. */
export const DECO_CART = { x: -14.5, z: -6.4, w: 2.2, d: 1 };
/** The baker lives above it. Until then it is a building site. */
export const BAKERY = { x: -19, z: 7.5, w: 5, d: 4 };
/** The curator lives above it. Until then it is a building site. */
export const MUSEUM = { x: 20.4, z: -0.6, w: 6, d: 4 };
/** The florist lives above it. Until then it is a building site. */
export const FLOWER_SHOP = { x: 20.4, z: -9, w: 5, d: 4 };
/** The teacher lives above it. Until then it is a building site. */
export const SCHOOL = { x: -19, z: -10.5, w: 5.5, d: 4 };
/** The smith lives above it. Until then it is a building site. */
export const WORKSHOP = { x: 20.4, z: 9, w: 5, d: 4 };
export const POND = { x: -15, z: 15.5, r: 2.4 };
export const PATH_WIDTH = 1.5;
export const LAMPS: [number, number][] = [[2, -3], [8.2, 1.6], [-1.6, 9], [-14.8, -2.2], [8.4, 14.8], [1.6, 5]];
export const TREES: Point[] = [
  { x: -17, z: -3 }, { x: -16, z: 3 }, { x: 17, z: -15 }, { x: -4, z: -15 }, { x: 8, z: -15 },
  { x: -17, z: -15 }, { x: 17, z: 5 }, { x: 3, z: 17 }, { x: -8, z: 16 }, { x: 17, z: 16 },
];

export const PLACES = {
  crate: { x: -1.5, z: 1 },
  shop: { x: 6, z: -5.6 },
  ideaTree: { x: -1, z: -9 },
  homeDoor: { x: -10, z: -6.9 },
  /** Beside the front door, for everybody. */
  chest: { x: -7.6, z: -6.4 },
  bed: { x: BED.x, z: BED.z },
  wardrobe: { x: WARDROBE.x, z: WARDROBE.z },
  animalStore: { x: 5, z: 1.6 },
  decoCart: { x: -14.5, z: -5.7 },
  bakery: { x: -19, z: 10.1 },
  museum: { x: 20.4, z: 2 },
  flowerShop: { x: 20.4, z: -6.4 },
  school: { x: -19, z: -7.9 },
  beachGate: { x: 0, z: 23.8 },
  forestGate: { x: -23.8, z: 0 },
  mountainGate: { x: 2, z: -23.8 },
  farmGate: { x: 23.8, z: 4.6 },
  workshop: { x: 20.4, z: 11.6 },
  emptyHouse: { x: 5, z: 13 },
  spawn0: { x: 0, z: -2 },
  spawn1: { x: 1.5, z: -2 },
} satisfies Record<string, Point>;

export const OBSTACLES: Obstacle[] = [
  ...HOUSES.map(({ x, z, w, d }) => ({ kind: 'box' as const, x, z, w, d })),
  { kind: 'box', ...SHOP },
  { kind: 'box', ...ANIMAL_STORE },
  { kind: 'box', ...DECO_CART },
  { kind: 'box', ...BAKERY },
  { kind: 'box', ...MUSEUM },
  { kind: 'box', ...FLOWER_SHOP },
  { kind: 'box', ...SCHOOL },
  { kind: 'box', ...WORKSHOP },
  { kind: 'circle', ...PLACES.crate, r: 0.6 },
  { kind: 'circle', ...PLACES.chest, r: 0.6 },
  { kind: 'circle', ...PLACES.ideaTree, r: 1 },
  { kind: 'circle', ...POND },
  ...TREES.map((tree) => ({ kind: 'circle' as const, ...tree, r: 0.5 })),
];

/** The spot before the Idea Tree, where the paths meet. */
export const CROSSING = 1;
/** The spot in front of the animal store. */
export const STORE_SPOT = 11;
/** And the one in front of the decoration cart. */
export const CART_SPOT = 12;
/** And the one in front of the bakery. */
export const BAKERY_SPOT = 13;
/** And the one in front of the museum. */
export const MUSEUM_SPOT = 14;
/** And the one in front of the flower shop. */
export const FLOWER_SPOT = 15;
/** And the one in front of the school. */
export const SCHOOL_SPOT = 16;
/** And the one in front of the workshop. */
export const WORKSHOP_SPOT = 18;
/** Where villagers stroll. Neighbours are joined by straight, clear paths. */
export const SPOTS: (Point & { next: number[] })[] = [
  { x: 6, z: -4.4, next: [1, 4] },
  { x: 0, z: -4, next: [0, 2, 7] },
  { x: 0, z: 4, next: [1, 3, 5, STORE_SPOT] },
  { x: 10, z: 3, next: [2, 4, 6, STORE_SPOT, MUSEUM_SPOT] },
  { x: 10, z: -4, next: [0, 3, FLOWER_SPOT] },
  { x: 0, z: 14, next: [2, 6, 10] },
  { x: 10, z: 14, next: [3, 5, WORKSHOP_SPOT] },
  { x: -6, z: -4, next: [1, 8] },
  { x: -13.4, z: -3.2, next: [7, 9, CART_SPOT, SCHOOL_SPOT] },
  { x: -13.4, z: 11.4, next: [8, 10, BAKERY_SPOT] },
  { x: -6, z: 11.4, next: [5, 9] },
  { x: 5, z: 2.1, next: [2, 3] },
  { x: -14.2, z: -4.8, next: [8] },
  { x: -19, z: 11.4, next: [9] },
  { x: 20.4, z: 3, next: [3] },
  { x: 20.4, z: -5.4, next: [4] },
  { x: -19, z: -6.9, next: [8, 17] },
  { x: -21.4, z: -6.9, next: [SCHOOL_SPOT] },
  { x: 20.4, z: 12.9, next: [6] },
];

/** How far a point is from the middle of the nearest path. */
export function pathDistance(x: number, z: number): number {
  let nearest = Infinity;
  for (const from of SPOTS)
    for (const n of from.next) {
      const to = SPOTS[n]!;
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const t = Math.max(0, Math.min(1, ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz)));
      nearest = Math.min(nearest, Math.hypot(from.x + dx * t - x, from.z + dz * t - z));
    }
  return nearest;
}
