import { DECO_KINDS } from '../data/decorations';
import { FIND_IDS } from '../data/finds';
import { FLOWER_IDS } from '../data/flowers';
import { FRIEND_IDS } from '../data/friends';
import { FORAGE_IDS, LOG_TREES } from '../data/forest';
import { CHESTS, FRUIT_IDS, ISLAND_PALMS } from '../data/island';
import { ROOMS } from '../data/house';
import { SPOTS } from '../data/layout';
import { SEASON_IDS } from '../data/seasons';
import { BALL, BALL_STARTS, SNOWMAN_SPOTS } from '../data/snow';
import { ORES } from '../data/mountains';
import { HOUR } from './time';
import type { FindId, FlowerId, ForageId, Friend, FruitId, Home, Party, School, SeasonId, Snowball, Snowman, Tile, World } from './types';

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
    coins: 0,
    seeds: { sunflower: 0, wheat: 0, strawberry: 0, tomato: 0, cabbage: 0, pumpkin: 0, watermelon: 0, pineapple: 0 },
    sprinklers: 0,
    basket: {
      carrot: { normal: 0, golden: 0 },
      sunflower: { normal: 0, golden: 0 },
      strawberry: { normal: 0, golden: 0 },
      tomato: { normal: 0, golden: 0 },
      cabbage: { normal: 0, golden: 0 },
      pumpkin: { normal: 0, golden: 0 },
      watermelon: { normal: 0, golden: 0 },
      pineapple: { normal: 0, golden: 0 },
      wheat: { normal: 0, golden: 0 },
      bread: { normal: 0, golden: 0 },
      cookies: { normal: 0, golden: 0 },
      carrotCake: { normal: 0, golden: 0 },
      strawberryTart: { normal: 0, golden: 0 },
      pizza: { normal: 0, golden: 0 },
      pumpkinPie: { normal: 0, golden: 0 },
      forestPie: { normal: 0, golden: 0 },
      tropicalCake: { normal: 0, golden: 0 },
      ...(Object.fromEntries(FRUIT_IDS.map((id) => [id, { normal: 0, golden: 0 }])) as Record<FruitId, { normal: number; golden: number }>),
      wood: { normal: 0, golden: 0 },
      stone: { normal: 0, golden: 0 },
      ...(Object.fromEntries(FORAGE_IDS.map((id) => [id, { normal: 0, golden: 0 }])) as Record<ForageId, { normal: number; golden: number }>),
      egg: { normal: 0, golden: 0 },
      wool: { normal: 0, golden: 0 },
      bouquet: { normal: 0, golden: 0 },
      fineBouquet: { normal: 0, golden: 0 },
      ...(Object.fromEntries(FIND_IDS.map((id) => [id, { normal: 0, golden: 0 }])) as Record<FindId, { normal: number; golden: number }>),
    },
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
    fencePieces: 0,
    goods: [],
    decorations: [],
    decoBox: Object.fromEntries(DECO_KINDS.map((kind) => [kind, 0])) as World['decoBox'],
    cosy: [],
    friends: Object.fromEntries(FRIEND_IDS.map((id) => [id, newFriend()])) as World['friends'],
    oven: [],
    home: newHome(),
    shells: [],
    insects: [],
    forage: [],
    logs: noLogs(),
    rocks: ORES.map(() => 0),
    dull: 0,
    bigSprinklers: 0,
    found: [],
    given: [],
    flowers: [],
    flowerSeeds: noFlowers(),
    picked: noFlowers(),
    school: newSchool(),
    donations: 0,
    bargain: { item: null, cheap: {} },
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
