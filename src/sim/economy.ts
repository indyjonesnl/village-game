import { CROP_IDS, CROPS, GOLDEN_FACTOR } from '../data/crops';
import { SPRINKLER_PRICE } from '../data/ideas';
import type { PaidSeed, World } from './types';

export type ShopItem = PaidSeed | 'sprinkler';

export const SHOP_ORDER: ShopItem[] = [...CROP_IDS.filter((id) => id !== 'carrot'), 'sprinkler'];

export const priceOf = (item: ShopItem): number => (item === 'sprinkler' ? SPRINKLER_PRICE : CROPS[item].seedPrice);

export const stockOf = (world: World, item: ShopItem): number =>
  item === 'sprinkler' ? world.sprinklers : world.seeds[item];

function addStock(world: World, item: ShopItem, amount: number): void {
  if (item === 'sprinkler') world.sprinklers += amount;
  else world.seeds[item] += amount;
}

export const shopItems = (world: World): ShopItem[] => SHOP_ORDER.filter((item) => world.ideas.includes(item));

export function buy(world: World, item: ShopItem): boolean {
  if (!shopItems(world).includes(item) || world.coins < priceOf(item)) return false;
  world.coins -= priceOf(item);
  addStock(world, item, 1);
  return true;
}

export function sellBack(world: World, item: ShopItem): boolean {
  if (stockOf(world, item) < 1) return false;
  addStock(world, item, -1);
  world.coins += priceOf(item);
  return true;
}

export const basketCount = (world: World): number =>
  CROP_IDS.reduce((sum, id) => sum + world.basket[id].normal + world.basket[id].golden, 0);

/** Sells the whole harvest and returns the coins earned. */
export function sellBasket(world: World): number {
  let earned = 0;
  for (const id of CROP_IDS) {
    const { normal, golden } = world.basket[id];
    earned += (normal + golden * GOLDEN_FACTOR) * CROPS[id].sellPrice;
    world.basket[id] = { normal: 0, golden: 0 };
  }
  world.coins += earned;
  return earned;
}
