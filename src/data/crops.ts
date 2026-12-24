import type { CropId } from '../sim/types';

export interface CropInfo {
  seedPrice: number;
  sellPrice: number;
  /** Hours to ripen on dry soil; wet soil takes half as long. */
  dryHours: number;
}

export const CROPS: Record<CropId, CropInfo> = {
  carrot: { seedPrice: 0, sellPrice: 5, dryHours: 12 },
  sunflower: { seedPrice: 5, sellPrice: 12, dryHours: 16 },
  wheat: { seedPrice: 8, sellPrice: 18, dryHours: 18 },
  strawberry: { seedPrice: 10, sellPrice: 25, dryHours: 24 },
  tomato: { seedPrice: 15, sellPrice: 40, dryHours: 32 },
  cabbage: { seedPrice: 18, sellPrice: 50, dryHours: 40 },
  pumpkin: { seedPrice: 20, sellPrice: 60, dryHours: 48 },
  watermelon: { seedPrice: 30, sellPrice: 90, dryHours: 60 },
  pineapple: { seedPrice: 40, sellPrice: 125, dryHours: 72 },
};

export const CROP_IDS = Object.keys(CROPS) as CropId[];
export const GOLDEN_CHANCE = 0.15;
export const GOLDEN_FACTOR = 3;
/** Children plant first and water a moment later, so "always wet" allows a small gap. */
export const ALWAYS_WET_SHARE = 0.9;
export const WET_HOURS = 12;
