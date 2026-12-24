import type { DecoKind, GiftHat, SeasonId } from '../sim/types';
import type { Point } from './layout';

/** What stands on the crossing before the Idea Tree on the last day of a season: a nest, rockets, a pot or a tree. */
export const STAGE = { x: 0, z: -4, r: 0.8 };
/** Where villagers stand around it, on the paths. The side of the camera stays open for the children. */
export const GATHERING: Point[] = [
  { x: -2.3, z: -4.6 }, { x: 2.3, z: -4.7 }, { x: -2.6, z: -3.4 }, { x: 2.6, z: -3.5 }, { x: -3.6, z: -4.3 },
  { x: 3.7, z: -4.6 }, { x: -4.7, z: -3.6 }, { x: 4.9, z: -4 }, { x: -5.6, z: -4.4 },
];
/** In winter there is a parcel for each child. */
export const PARCELS: [Point, Point] = [{ x: -0.7, z: -2.75 }, { x: 0.7, z: -2.75 }];

/** The first year that children join in brings a hat, the second a decoration. */
export const FESTIVALS: Record<SeasonId, { hat: GiftHat; piece: DecoKind }> = {
  spring: { hat: 'chickHat', piece: 'bigEgg' },
  summer: { hat: 'rocketHat', piece: 'partyRocket' },
  autumn: { hat: 'pumpkinHat', piece: 'soupPot' },
  winter: { hat: 'treeHat', piece: 'lightTree' },
};

export const EGGS = 12;
export const EGG_COINS = 5;
export const ALL_EGGS_COINS = 60;
/** From this hour on the eggs that are still hidden sparkle. */
export const EGG_HINT_HOUR = 12;

/** Rockets wait for the evening, unless everybody who plays is this near. */
export const ROCKET_HOUR = 18;
export const TOGETHER = 7;

/** For every new kind in the soup. */
export const SOUP_COINS = 15;

export const ORNAMENT_PLACES = 24;
/** Four baubles, a light and a star. */
export const ORNAMENTS = ['#e63946', '#ffc93c', '#3f8efc', '#ff8fd0', '#fff0b8', '#ffd84a'];
