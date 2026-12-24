import { FENCE_PRICE, GOOD_IDS, GOODS, MAX_FENCES } from '../data/animals';
import { BAKE_IDS, RECIPES } from '../data/bakery';
import { CROP_IDS, CROPS, GOLDEN_FACTOR } from '../data/crops';
import { FIND_IDS, FISH, SHELLS } from '../data/finds';
import { BOUQUET_IDS, BOUQUETS } from '../data/flowers';
import { SPRINKLER_PRICE } from '../data/ideas';
import type { BakeId, BouquetId, CropId, FishId, GoodId, IdeaId, PaidSeed, ProductId, ShellId, World } from './types';

/** Fences come from the animal store, the rest from the shop. */
export type ShopItem = PaidSeed | 'sprinkler' | 'fence';

export const PRODUCT_IDS: ProductId[] = [...CROP_IDS, ...GOOD_IDS, ...BAKE_IDS, ...BOUQUET_IDS, ...FIND_IDS];
export function sellPrice(id: ProductId): number {
  if (id in RECIPES) return RECIPES[id as BakeId].sellPrice;
  if (id in BOUQUETS) return BOUQUETS[id as BouquetId].sellPrice;
  if (id in FISH) return FISH[id as FishId].sellPrice;
  if (id in SHELLS) return SHELLS[id as ShellId].sellPrice;
  return (id in GOODS ? GOODS[id as GoodId] : CROPS[id as CropId]).sellPrice;
}

/** The bakery opens when the baker lives here, and brings wheat to the shop. */
export const bakeryOpen = (world: World): boolean => world.villagers.some((v) => v.id === 'baker');
const unlocked = (world: World, item: ShopItem): boolean => (item === 'wheat' ? bakeryOpen(world) : world.ideas.includes(item as IdeaId));

export const flowerShopOpen = (world: World): boolean => world.villagers.some((v) => v.id === 'florist');

/** The animal store is run by the newcomer. */
export const storeOpen = (world: World): boolean => world.arrival === 'done';

export const SHOP_ORDER: ShopItem[] = [...CROP_IDS.filter((id) => id !== 'carrot'), 'sprinkler'];

export function priceOf(item: ShopItem): number {
  if (item === 'fence') return FENCE_PRICE;
  return item === 'sprinkler' ? SPRINKLER_PRICE : CROPS[item].seedPrice;
}

export function stockOf(world: World, item: ShopItem): number {
  if (item === 'fence') return world.fencePieces;
  return item === 'sprinkler' ? world.sprinklers : world.seeds[item];
}

function addStock(world: World, item: ShopItem, amount: number): void {
  if (item === 'fence') world.fencePieces += amount;
  else if (item === 'sprinkler') world.sprinklers += amount;
  else world.seeds[item] += amount;
}

export const shopItems = (world: World): ShopItem[] => SHOP_ORDER.filter((item) => unlocked(world, item));

/** Whether there are coins and room for one more fence. */
export const canBuyFence = (world: World): boolean => onSale(world, 'fence') && world.coins >= FENCE_PRICE;

const onSale = (world: World, item: ShopItem): boolean =>
  item === 'fence' ? storeOpen(world) && world.fencePieces + world.fences.length < MAX_FENCES : shopItems(world).includes(item);

export function buy(world: World, item: ShopItem): boolean {
  if (!onSale(world, item) || world.coins < priceOf(item)) return false;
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
  PRODUCT_IDS.reduce((sum, id) => sum + world.basket[id].normal + world.basket[id].golden, 0);

/** What the whole harvest would earn. */
export const basketValue = (world: World): number =>
  PRODUCT_IDS.reduce((sum, id) => sum + (world.basket[id].normal + world.basket[id].golden * GOLDEN_FACTOR) * sellPrice(id), 0);

/** What the next one of this crop earns: ordinary ones go first, golden ones are kept longest. */
export const nextValue = (world: World, id: ProductId): number => sellPrice(id) * (world.basket[id].normal === 0 && world.basket[id].golden > 0 ? GOLDEN_FACTOR : 1);

/** Sells a single one and returns the coins earned. */
export function sellOne(world: World, id: ProductId): number {
  const pile = world.basket[id];
  if (pile.normal + pile.golden === 0) return 0;
  const earned = nextValue(world, id);
  if (pile.normal > 0) pile.normal--;
  else pile.golden--;
  world.coins += earned;
  return earned;
}

/** Sells the whole harvest and returns the coins earned. */
export function sellBasket(world: World): number {
  const earned = basketValue(world);
  for (const id of PRODUCT_IDS) world.basket[id] = { normal: 0, golden: 0 };
  world.coins += earned;
  return earned;
}
