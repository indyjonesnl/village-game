import { BOUQUETS } from './flowers';
import type { FriendId, GiftHat, ProductId } from '../sim/types';

export const MAX_HEARTS = 5;
export const HEART_POINTS = 8;
/** What makes a friendship grow. Nothing ever makes it shrink. */
export const POINTS = { hello: 1, gift: 2, baked: 2, favourite: 2, golden: 2, wish: 6, treat: 2 };
/** Friends help from the first number of hearts, and best friends from the second. */
export const HELP_HEARTS = [2, 5] as const;

export const FRIENDS: Record<FriendId, { favourites: ProductId[]; hat?: GiftHat }> = {
  shopkeeper: { favourites: ['strawberry', 'wool', 'strawberryTart'], hat: 'starHat' },
  gardener: { favourites: ['sunflower', 'tomato', 'pizza'] },
  child: { favourites: ['watermelon', 'cookies', 'carrotCake'] },
  newcomer: { favourites: ['carrot', 'pumpkin', 'pumpkinPie'] },
  baker: { favourites: ['wheat', 'egg', 'strawberry'], hat: 'chefHat' },
  curator: { favourites: ['starfish', 'conch', 'seahorse', 'cookies'] },
  florist: { favourites: ['tomato', 'carrotCake', 'spiralShell'], hat: 'petalHat' },
  teacher: { favourites: ['bread', 'strawberryTart', 'starfish'], hat: 'gradCap' },
  smith: { favourites: ['forestPie', 'bread', 'catfish'], hat: 'minerHat' },
};
/** Everybody loves a bouquet. */
export const isFavourite = (id: FriendId, item: ProductId): boolean => item in BOUQUETS || FRIENDS[id].favourites.includes(item);
export const FRIEND_IDS = Object.keys(FRIENDS) as FriendId[];
/** Every morning the gardener waters this many plants, as a friend and as a best friend. */
export const WATERED = [6, 12] as const;
export const SEEDS_GIVEN = 3;
export const SURPRISE_COINS = 15;
/** Wood and stone from the smith every morning, as a friend and as a best friend. */
export const MATERIALS_GIVEN = [1, 2] as const;
/** Wishes also bring a decoration of at most this price, or seeds. */
export const PRESENT_PRICE = 50;
