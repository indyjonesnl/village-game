import type { DecoKind, GiftHat } from '../sim/types';

export interface Seat {
  x: number;
  z: number;
  height: number;
  /** Quarter turns from the way the piece faces. */
  turn: number;
}

export interface DecoInfo {
  price: number;
  /** Half its width and half its depth in metres, while it faces the camera. */
  half: [number, number];
  /** Solid pieces cannot be walked through. */
  solid: boolean;
  seats?: Seat[];
  /** Rugs lie under everything else and pictures hang above it; most things simply stand. */
  layer?: 'floor' | 'wall';
  /** Sold from the catalogue in the house instead of the cart. */
  home?: true;
  /** What do does with it. */
  use?: 'switch' | 'play' | 'hug' | 'sleep' | 'collect';
}

const BENCH_SEATS: Seat[] = [{ x: -0.34, z: 0.02, height: 0.42, turn: 0 }, { x: 0.34, z: 0.02, height: 0.42, turn: 0 }];

export const DECORATIONS: Record<DecoKind, DecoInfo> = {
  flowerBed: { price: 10, half: [0.45, 0.45], solid: false },
  bush: { price: 10, half: [0.45, 0.45], solid: true },
  smallTree: { price: 30, half: [0.35, 0.35], solid: true },
  steppingStones: { price: 5, half: [0.45, 0.45], solid: false },
  bench: { price: 30, half: [0.75, 0.35], solid: true, seats: BENCH_SEATS },
  picnicTable: { price: 50, half: [0.8, 0.8], solid: true, seats: [{ x: 0, z: -0.62, height: 0.38, turn: 0 }, { x: 0, z: 0.62, height: 0.38, turn: 2 }] },
  swing: { price: 80, half: [0.9, 0.45], solid: true, seats: [{ x: 0, z: 0, height: 0.45, turn: 0 }] },
  lantern: { price: 20, half: [0.2, 0.2], solid: true },
  stringLights: { price: 40, half: [1.4, 0.15], solid: false },
  campfire: { price: 60, half: [0.5, 0.5], solid: true },
  fountain: { price: 200, half: [1.1, 1.1], solid: true },
  scarecrow: { price: 40, half: [0.3, 0.3], solid: true },
  balloonArch: { price: 80, half: [1.2, 0.25], solid: false },
  snowman: { price: 50, half: [0.35, 0.35], solid: true },
  trough: { price: 40, half: [0.7, 0.3], solid: true },
  hutch: { price: 80, half: [0.7, 0.55], solid: true },
  chair: { price: 20, half: [0.4, 0.4], solid: true, home: true, seats: [{ x: 0, z: 0.04, height: 0.45, turn: 0 }] },
  sofa: { price: 80, half: [0.95, 0.45], solid: true, home: true, seats: [{ x: -0.38, z: 0.08, height: 0.42, turn: 0 }, { x: 0.38, z: 0.08, height: 0.42, turn: 0 }] },
  beanbag: { price: 30, half: [0.45, 0.45], solid: true, home: true, seats: [{ x: 0, z: 0.08, height: 0.32, turn: 0 }] },
  cosyBed: { price: 60, half: [0.5, 0.95], solid: true, home: true, use: 'sleep' },
  table: { price: 40, half: [0.7, 0.45], solid: true, home: true },
  bookcase: { price: 60, half: [0.7, 0.3], solid: true, home: true },
  toyChest: { price: 30, half: [0.5, 0.35], solid: true, home: true },
  floorLamp: { price: 30, half: [0.25, 0.25], solid: true, home: true, use: 'switch' },
  fireplace: { price: 120, half: [0.8, 0.4], solid: true, home: true, use: 'switch' },
  piano: { price: 150, half: [0.85, 0.45], solid: true, home: true, use: 'play' },
  musicPlayer: { price: 60, half: [0.4, 0.3], solid: true, home: true, use: 'switch' },
  fishTank: { price: 80, half: [0.6, 0.3], solid: true, home: true },
  teddy: { price: 40, half: [0.4, 0.4], solid: true, home: true, use: 'hug' },
  painting: { price: 20, half: [0.45, 0.3], solid: false, home: true, layer: 'wall' },
  clock: { price: 15, half: [0.45, 0.3], solid: false, home: true, layer: 'wall' },
  roundRug: { price: 30, half: [1.1, 1.1], solid: false, home: true, layer: 'floor' },
  longRug: { price: 40, half: [1.4, 0.7], solid: false, home: true, layer: 'floor' },
  moonLamp: { price: 0, half: [0.35, 0.35], solid: true, home: true, use: 'switch' },
  gnome: { price: 0, half: [0.25, 0.25], solid: true },
  goldenCapybara: { price: 0, half: [0.45, 0.6], solid: true },
  sandcastle: { price: 0, half: [0.6, 0.6], solid: true },
  goldenFish: { price: 0, half: [0.45, 0.45], solid: true },
  chalkboard: { price: 0, half: [0.6, 0.35], solid: true, home: true },
  globe: { price: 0, half: [0.35, 0.35], solid: true, home: true },
  schoolBell: { price: 0, half: [0.4, 0.3], solid: true },
  schoolBag: { price: 0, half: [0.35, 0.3], solid: true, home: true },
  dinoStatue: { price: 0, half: [0.8, 0.45], solid: true },
  bigEgg: { price: 0, half: [0.4, 0.4], solid: true },
  partyRocket: { price: 0, half: [0.35, 0.35], solid: true },
  soupPot: { price: 0, half: [0.6, 0.6], solid: true },
  lightTree: { price: 0, half: [0.6, 0.6], solid: true },
  feeder: { price: 0, half: [0.6, 0.4], solid: true },
  collectCart: { price: 0, half: [0.75, 0.5], solid: true, use: 'collect' },
  birdhouse: { price: 0, half: [0.25, 0.25], solid: true },
  logBench: { price: 0, half: [0.8, 0.35], solid: true, seats: BENCH_SEATS },
  gemLamp: { price: 0, half: [0.3, 0.3], solid: true },
  windmill: { price: 0, half: [0.45, 0.45], solid: true },
  well: { price: 0, half: [0.6, 0.6], solid: true },
  playhouse: { price: 0, half: [1, 0.9], solid: true },
};
export const DECO_KINDS = Object.keys(DECORATIONS) as DecoKind[];
/** The rest are presents, or come from the workshop. */
export const SHOP_DECOS = DECO_KINDS.filter((kind) => DECORATIONS[kind].price > 0);
/** What makes the village cosier: everything on sale, and the pretty things from the workshop. */
export const COSY_KINDS: DecoKind[] = [...SHOP_DECOS, 'birdhouse', 'logBench', 'gemLamp', 'windmill', 'well', 'playhouse'];
export const GARDEN_SHOP = SHOP_DECOS.filter((kind) => !DECORATIONS[kind].home);
export const HOME_SHOP = SHOP_DECOS.filter((kind) => DECORATIONS[kind].home);
export const DECO_COLORS = ['#e4572e', '#ffc93c', '#5fb548', '#4cc9f0', '#8f6fc4', '#ff8fab'];
export const MAX_DECORATIONS = 300;

/** What a cosier village brings, by the number of hearts. */
export const COSY_PRESENTS: { hearts: number; hat?: GiftHat; piece?: DecoKind }[] = [
  { hearts: 3, hat: 'rainbowHat' },
  { hearts: 7, piece: 'gnome' },
  { hearts: 11, hat: 'butterflyHat' },
  { hearts: 16, piece: 'goldenCapybara' },
  { hearts: 20, hat: 'nightCap' },
  { hearts: 26, piece: 'moonLamp' },
  { hearts: 33, hat: 'houseHat' },
];
