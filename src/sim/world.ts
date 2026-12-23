import { DECO_KINDS } from '../data/decorations';
import { SPOTS } from '../data/layout';
import { HOUR } from './time';
import type { Tile, World } from './types';

/** Empty soil: a block of the field. Columns left of the first field have negative numbers. */
function makeTiles(fromColumn: number, columns: number, fromRow: number, rows: number): Tile[] {
  return Array.from({ length: rows * columns }, (_, i) => ({
    gx: fromColumn + (i % columns),
    gz: fromRow + Math.floor(i / columns),
    crop: null,
    wetTicks: 0,
    sprinkler: false,
  }));
}

export const FIELD_IDEAS = ['bigField', 'wideField', 'hugeField'] as const;
/** The soil that each field idea adds. Saved villages rely on these and their order. */
export const FIELD_PARTS: Record<(typeof FIELD_IDEAS)[number], () => Tile[]> = {
  bigField: () => makeTiles(0, 4, 3, 3),
  wideField: () => makeTiles(-2, 2, 0, 6),
  hugeField: () => makeTiles(-2, 6, 6, 2),
};

/** The whole empty field of a village with these ideas. */
export const fieldFor = (ideas: readonly unknown[]): Tile[] => [
  ...makeTiles(0, 4, 0, 3),
  ...FIELD_IDEAS.filter((id) => ideas.includes(id)).flatMap((id) => FIELD_PARTS[id]()),
];

export function createWorld(seed: number): World {
  return {
    rng: seed >>> 0,
    tick: 0,
    clock: 8 * HOUR,
    day: 1,
    coins: 0,
    seeds: { sunflower: 0, strawberry: 0, tomato: 0, pumpkin: 0, watermelon: 0 },
    sprinklers: 0,
    basket: {
      carrot: { normal: 0, golden: 0 },
      sunflower: { normal: 0, golden: 0 },
      strawberry: { normal: 0, golden: 0 },
      tomato: { normal: 0, golden: 0 },
      pumpkin: { normal: 0, golden: 0 },
      watermelon: { normal: 0, golden: 0 },
      egg: { normal: 0, golden: 0 },
      wool: { normal: 0, golden: 0 },
    },
    tiles: fieldFor([]),
    deeds: { harvest: 0, water: 0, plant: 0, harvestStrawberry: 0, harvestPumpkin: 0 },
    ideas: [],
    goldenSeen: false,
    arrival: 'none',
    gifts: [],
    avatars: [],
    players: [],
    villagers: ([['shopkeeper', 0], ['gardener', 9], ['child', 2]] as const).map(([id, spot]) => ({
      id,
      x: SPOTS[spot]!.x,
      z: SPOTS[spot]!.z,
      facing: 0,
      spot,
      waitTicks: 0,
      seat: null,
    })),
    animals: [],
    fences: [],
    fencePieces: 0,
    goods: [],
    decorations: [],
    decoBox: Object.fromEntries(DECO_KINDS.map((kind) => [kind, 0])) as World['decoBox'],
    cosy: [],
  };
}
