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
  gnome: { price: 0, half: [0.25, 0.25], solid: true },
  goldenCapybara: { price: 0, half: [0.45, 0.6], solid: true },
};
export const DECO_KINDS = Object.keys(DECORATIONS) as DecoKind[];
/** The rest are presents. */
export const SHOP_DECOS = DECO_KINDS.filter((kind) => DECORATIONS[kind].price > 0);
export const DECO_COLORS = ['#e4572e', '#ffc93c', '#5fb548', '#4cc9f0', '#8f6fc4', '#ff8fab'];
export const MAX_DECORATIONS = 150;

/** What a cosier village brings, by the number of hearts. */
export const COSY_PRESENTS: { hearts: number; hat?: GiftHat; piece?: DecoKind }[] = [
  { hearts: 3, hat: 'rainbowHat' },
  { hearts: 7, piece: 'gnome' },
  { hearts: 11, hat: 'butterflyHat' },
  { hearts: 16, piece: 'goldenCapybara' },
];
