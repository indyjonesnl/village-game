import { HOUR } from './time';
import type { Tile, World } from './types';

export const FIELD_COLUMNS = 4;
const START_ROWS = 3;

/** Empty soil for the given rows of the field. */
export function makeTiles(fromRow: number, rows: number): Tile[] {
  return Array.from({ length: rows * FIELD_COLUMNS }, (_, i) => ({
    gx: i % FIELD_COLUMNS,
    gz: fromRow + Math.floor(i / FIELD_COLUMNS),
    crop: null,
    wetTicks: 0,
    sprinkler: false,
  }));
}

export function createWorld(seed: number): World {
  return {
    rng: seed >>> 0,
    tick: 0,
    clock: 8 * HOUR,
    day: 1,
    coins: 0,
    seeds: { sunflower: 0, strawberry: 0, pumpkin: 0 },
    sprinklers: 0,
    basket: {
      carrot: { normal: 0, golden: 0 },
      sunflower: { normal: 0, golden: 0 },
      strawberry: { normal: 0, golden: 0 },
      pumpkin: { normal: 0, golden: 0 },
    },
    tiles: makeTiles(0, START_ROWS),
    deeds: { harvest: 0, water: 0, plant: 0, harvestStrawberry: 0 },
    ideas: [],
    goldenSeen: false,
    arrival: 'none',
    gifts: [],
    avatars: [],
    players: [],
    villagers: ['shopkeeper', 'gardener', 'child'].map((id, spot) => ({ id, x: 0, z: 0, facing: 0, spot, waitTicks: 0 })),
  };
}
