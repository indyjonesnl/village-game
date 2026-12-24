import type { CrystalId, DecoKind, FindId, FishId, FlowerId, FossilId, GemId, GiftHat, InsectId, SeaId, ShellId } from '../sim/types';
import { SEA } from './island';

export interface FishInfo {
  sellPrice: number;
  water: 'pond' | 'sea' | 'ice';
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
  arcticChar: { sellPrice: 14, water: 'ice', size: 2 },
  snowCrab: { sellPrice: 22, water: 'ice', size: 1 },
  icefish: { sellPrice: 26, water: 'ice', size: 2, when: 'day' },
  seaAngel: { sellPrice: 30, water: 'ice', size: 1, when: 'night' },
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
/** What rocks hold, and where: 0 is the slope, 1 to 3 are the halls of the cave. */
export interface TreasureInfo {
  sellPrice: number;
  halls: number[];
}
const GEMS: Record<GemId, TreasureInfo> = {
  quartz: { sellPrice: 12, halls: [0, 1] },
  amethyst: { sellPrice: 20, halls: [1] },
  topaz: { sellPrice: 28, halls: [1, 2] },
  emerald: { sellPrice: 36, halls: [2] },
  ruby: { sellPrice: 44, halls: [2] },
  diamond: { sellPrice: 80, halls: [3] },
};
const FOSSILS: Record<FossilId, TreasureInfo> = {
  fern: { sellPrice: 18, halls: [0, 1] },
  ammonite: { sellPrice: 24, halls: [1, 3] },
  trilobite: { sellPrice: 34, halls: [2, 3] },
  dinoTooth: { sellPrice: 60, halls: [3] },
};
export const TREASURES: Record<GemId | FossilId, TreasureInfo> = { ...GEMS, ...FOSSILS };
export const GEM_IDS = Object.keys(GEMS) as GemId[];
export const FOSSIL_IDS = Object.keys(FOSSILS) as FossilId[];
export const CRYSTAL_IDS: CrystalId[] = ['starFlake', 'fernFlake', 'needleFlake', 'rainbowFlake'];
export const SEA_IDS = Object.keys(SEA) as SeaId[];
export const FISH_IDS = Object.keys(FISH) as FishId[];
export const SHELL_IDS = Object.keys(SHELLS) as ShellId[];
export const INSECT_IDS = Object.keys(INSECTS) as InsectId[];
/** Everything the museum would like to have. */
export const FIND_IDS: FindId[] = [...FISH_IDS, ...SHELL_IDS, ...INSECT_IDS, ...GEM_IDS, ...FOSSIL_IDS, ...CRYSTAL_IDS, ...SEA_IDS];

/** Presents for giving this many different finds. */
export const MUSEUM_PRESENTS: { count: number; hat?: GiftHat; piece?: DecoKind }[] = [
  { count: 4, hat: 'sailorHat' },
  { count: 8, piece: 'sandcastle' },
  { count: 12, hat: 'fishHat' },
  { count: 18, piece: 'goldenFish' },
  { count: 24, hat: 'ladybirdHat' },
  { count: 32, piece: 'dinoStatue' },
  { count: 40, hat: 'gemCrown' },
  { count: 48, hat: 'penguinHat' },
  { count: 56, hat: 'parrotHat' },
];

/** Chances for a golden find. Only kinds that are already known can be golden: the first is for the museum. */
export const GOLDEN_FIND = { shell: 0.1, hooked: 0.05, inTime: 0.15, curator: 0.15, rushed: 0.05, quiet: 0.15, rock: 0.1 };
