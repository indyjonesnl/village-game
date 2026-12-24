import type { DecoKind, FindId, FishId, FlowerId, GiftHat, InsectId, ShellId } from '../sim/types';

export interface FishInfo {
  sellPrice: number;
  water: 'pond' | 'sea';
  /** 1 to 3; all that shows before it is caught. */
  size: 1 | 2 | 3;
  /** Only by day or only at night. */
  when?: 'day' | 'night';
}

export const FISH: Record<FishId, FishInfo> = {
  goldfish: { sellPrice: 8, water: 'pond', size: 1 },
  perch: { sellPrice: 10, water: 'pond', size: 2 },
  catfish: { sellPrice: 18, water: 'pond', size: 3 },
  mackerel: { sellPrice: 10, water: 'sea', size: 2 },
  clownfish: { sellPrice: 12, water: 'sea', size: 1 },
  crab: { sellPrice: 14, water: 'sea', size: 1 },
  pufferfish: { sellPrice: 20, water: 'sea', size: 2, when: 'day' },
  seahorse: { sellPrice: 24, water: 'sea', size: 1, when: 'day' },
  swordfish: { sellPrice: 45, water: 'sea', size: 3, when: 'day' },
  squid: { sellPrice: 22, water: 'sea', size: 2, when: 'night' },
  anglerfish: { sellPrice: 36, water: 'sea', size: 2, when: 'night' },
  moonfish: { sellPrice: 48, water: 'sea', size: 3, when: 'night' },
};
export const SHELLS: Record<ShellId, { sellPrice: number; color: string }> = {
  cockle: { sellPrice: 8, color: '#f3e3cf' },
  scallop: { sellPrice: 10, color: '#ff9f8a' },
  spiralShell: { sellPrice: 14, color: '#c9a2e0' },
  starfish: { sellPrice: 18, color: '#ff7f50' },
  sandDollar: { sellPrice: 24, color: '#fff6e4' },
  conch: { sellPrice: 36, color: '#ffb3c6' },
};
export interface InsectInfo {
  sellPrice: number;
  home: 'forest' | 'village';
  when?: 'day' | 'night';
  /** Only comes to this flower. */
  flower?: FlowerId;
}
export const INSECTS: Record<InsectId, InsectInfo> = {
  caterpillar: { sellPrice: 8, home: 'forest' },
  grasshopper: { sellPrice: 10, home: 'forest' },
  bumblebee: { sellPrice: 14, home: 'forest', when: 'day' },
  dragonfly: { sellPrice: 26, home: 'forest', when: 'day' },
  moth: { sellPrice: 18, home: 'forest', when: 'night' },
  firefly: { sellPrice: 28, home: 'forest', when: 'night' },
  stagBeetle: { sellPrice: 36, home: 'forest', when: 'night' },
  ladybird: { sellPrice: 8, home: 'village', when: 'day' },
  monarch: { sellPrice: 20, home: 'village', flower: 'orangeFlower' },
  peacock: { sellPrice: 24, home: 'village', flower: 'purpleFlower' },
  mantis: { sellPrice: 30, home: 'village', flower: 'greenFlower' },
  rainbowButterfly: { sellPrice: 60, home: 'village', flower: 'rainbowFlower' },
};
export const FISH_IDS = Object.keys(FISH) as FishId[];
export const SHELL_IDS = Object.keys(SHELLS) as ShellId[];
export const INSECT_IDS = Object.keys(INSECTS) as InsectId[];
/** Everything the museum would like to have. */
export const FIND_IDS: FindId[] = [...FISH_IDS, ...SHELL_IDS, ...INSECT_IDS];

/** Presents for giving this many different finds. */
export const MUSEUM_PRESENTS: { count: number; hat?: GiftHat; piece?: DecoKind }[] = [
  { count: 4, hat: 'sailorHat' },
  { count: 8, piece: 'sandcastle' },
  { count: 12, hat: 'fishHat' },
  { count: 18, piece: 'goldenFish' },
  { count: 24, hat: 'ladybirdHat' },
];

/** Chances for a golden find. Only kinds that are already known can be golden: the first is for the museum. */
export const GOLDEN_FIND = { shell: 0.1, hooked: 0.05, inTime: 0.15, curator: 0.15, rushed: 0.05, quiet: 0.15 };
