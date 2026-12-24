import type { CropId, SeasonId } from '../sim/types';

/** Mornings in one season; the last one is for a party. */
export const SEASON_DAYS = 5;

/** What grows extra well. Everything can grow in every season. */
export const SEASONS: Record<SeasonId, { crops: CropId[] }> = {
  spring: { crops: ['carrot', 'strawberry'] },
  summer: { crops: ['sunflower', 'tomato', 'watermelon', 'pineapple'] },
  autumn: { crops: ['wheat', 'pumpkin'] },
  winter: { crops: ['carrot', 'cabbage'] },
};
export const SEASON_IDS = Object.keys(SEASONS) as SeasonId[];

/** A crop in its season: how often it gives one more, and how much more often it is golden. */
export const EXTRA_CHANCE = 0.5;
export const SEASON_GOLD = 2;

/** Spring showers: the chance in each of these hours, and how many hours one lasts. */
export const SHOWER = { chance: 0.1, from: 8, to: 17, hours: 1.5 };
