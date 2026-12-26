import { DECO_KINDS } from '../data/decorations';
import { FIND_IDS } from '../data/finds';
import { BOUQUET_IDS, FLOWER_IDS } from '../data/flowers';
import { GOOD_IDS } from '../data/animals';
import { BAKE_IDS } from '../data/bakery';
import { CROP_IDS } from '../data/crops';
import { FRIEND_IDS } from '../data/friends';
import { FORAGE_IDS, LOG_TREES } from '../data/forest';
import { CHESTS, FRUIT_IDS, ISLAND_PALMS } from '../data/island';
import { COLUMNS_PER_PLOT, FARM_COLUMN, FARM_FIELD, PAINT_PARTS } from '../data/farms';
import { ROOMS } from '../data/house';
import { SPOTS } from '../data/layout';
import { SEASON_IDS } from '../data/seasons';
import { BALL, BALL_STARTS, SNOWMAN_SPOTS } from '../data/snow';
import { ORES } from '../data/mountains';
import { HOUR } from './time';
import type { Farm, FlowerId, Friend, Home, Pack, PaidSeed, Party, ProductId, School, SeasonId, Snowball, Snowman, Tile, World } from './types';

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

/** The soil of a farm, for every size of its field. */
export const farmTiles = (plot: number, size: number): Tile[] =>
  FARM_FIELD.slice(0, size + 1).flatMap(([column, columns, row, rows]) => makeTiles(FARM_COLUMN + plot * COLUMNS_PER_PLOT + column, columns, row, rows));
export const newFarm = (owner: string): Farm => ({
  owner,
  field: 0,
  house: 0,
  rooms: ROOMS.map(() => ({ wall: 0, floor: 0 })),
  paint: Object.fromEntries(PAINT_PARTS.map((part) => [part, null])) as Farm['paint'],
});

export const newHome = (): Home => ({ walls: [0], floors: [0], rooms: ROOMS.map(() => ({ wall: 0, floor: 0 })) });
export const newFriend = (): Friend => ({ points: 0, hello: false, gifted: false, treated: false, wish: null });

export const noFlowers = () => Object.fromEntries(FLOWER_IDS.map((id) => [id, 0])) as Record<FlowerId, number>;
export const noLogs = (): number[] => LOG_TREES.map(() => 0);
export const noChests = (): boolean[] => CHESTS.map(() => false);
export const noPalms = (): number[] => ISLAND_PALMS.map(() => 0);
export const newBalls = (): Snowball[] => BALL_STARTS.map((at) => ({ ...at, r: BALL.start }));
export const newSnowmen = (): Snowman[] => SNOWMAN_SPOTS.map(() => ({ balls: [], hat: null }));
export const newSchool = (): School => ({ stars: 0, mornings: 0, pupils: {} });

export const newParty = (): Party => ({ started: false, thanked: false, eggs: [], found: 0, lit: false, soup: [], hung: [], hangs: 0, opened: [] });
export const noFestivals = () => Object.fromEntries(SEASON_IDS.map((id) => [id, 0])) as Record<SeasonId, number>;

const zero = <T extends string>(ids: readonly T[]) => Object.fromEntries(ids.map((id) => [id, 0])) as Record<T, number>;
/** Everything that goes in a basket. */
const PRODUCTS: ProductId[] = [...CROP_IDS, ...GOOD_IDS, ...BAKE_IDS, ...BOUQUET_IDS, ...FORAGE_IDS, ...FRUIT_IDS, 'wood', 'stone', ...FIND_IDS];

/** An empty backpack, or chest. */
export const newPack = (): Pack => ({
  coins: 0,
  seeds: zero(CROP_IDS.filter((id): id is PaidSeed => id !== 'carrot')),
  cheap: {},
  sprinklers: 0,
  bigSprinklers: 0,
  basket: Object.fromEntries(PRODUCTS.map((id) => [id, { normal: 0, golden: 0 }])) as Pack['basket'],
  fencePieces: 0,
  decoBox: zero(DECO_KINDS),
  flowerSeeds: noFlowers(),
  picked: noFlowers(),
});

export function createWorld(seed: number): World {
  return {
    rng: seed >>> 0,
    tick: 0,
    clock: 8 * HOUR,
    day: 1,
    calendar: 0,
    rain: 0,
    party: newParty(),
    partied: noFestivals(),
    packs: {},
    chest: newPack(),
    savings: {},
    tiles: fieldFor([]),
    deeds: { harvest: 0, water: 0, plant: 0, harvestStrawberry: 0, harvestPumpkin: 0, hearts: 0, cosy: 0, finds: 0, insects: 0, materials: 0 },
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
      chat: 0,
      guest: 0,
      visit: null,
    })),
    animals: [],
    fences: [],
    goods: [],
    decorations: [],
    cosy: [],
    friends: Object.fromEntries(FRIEND_IDS.map((id) => [id, newFriend()])) as World['friends'],
    oven: [],
    home: newHome(),
    farms: [],
    shells: [],
    insects: [],
    forage: [],
    logs: noLogs(),
    rocks: ORES.map(() => 0),
    dull: 0,
    found: [],
    given: [],
    flowers: [],
    school: newSchool(),
    donations: 0,
    bargain: { item: null },
    crystals: [],
    wild: [],
    snowballs: newBalls(),
    snowmen: newSnowmen(),
    snowmanDay: 0,
    corals: [],
    chests: noChests(),
    palms: noPalms(),
  };
}
