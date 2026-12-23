export type Slot = 0 | 1;
export type CropId = 'carrot' | 'sunflower' | 'strawberry' | 'tomato' | 'pumpkin' | 'watermelon';
export type PaidSeed = Exclude<CropId, 'carrot'>;
export type IdeaId = 'sunflower' | 'bigCan' | 'strawberry' | 'bigField' | 'wideField' | 'hugeField' | 'seedBag' | 'tomato' | 'pumpkin' | 'watermelon' | 'sprinkler';
export type Held = CropId | 'sprinkler';
export type GiftHat = 'goldenCrown' | 'sprinklerCap' | 'partyHat';

export interface Crop {
  id: CropId;
  growth: number;
  /** The part of `growth` earned on wet soil. */
  wetGrowth: number;
}

export interface Tile {
  gx: number;
  gz: number;
  crop: Crop | null;
  wetTicks: number;
  sprinkler: boolean;
}

export interface Deeds {
  harvest: number;
  water: number;
  plant: number;
  harvestStrawberry: number;
  harvestPumpkin: number;
}

export interface Avatar {
  id: string;
  name: string;
  skin: number;
  face: number;
  hair: number;
  hairColor: number;
  top: number;
  topColor: number;
  bottom: number;
  bottomColor: number;
  shoes: number;
  shoesColor: number;
  hat: number | GiftHat | null;
  extra: number | null;
}

export interface Player {
  slot: Slot;
  avatarId: string;
  x: number;
  z: number;
  /** Radians; 0 looks towards +z, a quarter turn looks towards +x. */
  facing: number;
  hopTicks: number;
  held: Held;
  inBed: boolean;
  moving: boolean;
}

export interface Villager {
  id: string;
  x: number;
  z: number;
  facing: number;
  /** The stroll spot this villager is at or walking to. */
  spot: number;
  waitTicks: number;
}

/** The whole village. Plain data, so it can be saved as JSON. */
export interface World {
  rng: number;
  tick: number;
  /** Steps since midnight. */
  clock: number;
  day: number;
  coins: number;
  seeds: Record<PaidSeed, number>;
  sprinklers: number;
  basket: Record<CropId, { normal: number; golden: number }>;
  tiles: Tile[];
  deeds: Deeds;
  ideas: IdeaId[];
  goldenSeen: boolean;
  arrival: 'none' | 'pending' | 'done';
  gifts: GiftHat[];
  avatars: Avatar[];
  players: Player[];
  villagers: Villager[];
}
