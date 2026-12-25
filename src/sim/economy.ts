import { FENCE_PRICE, GOOD_IDS, GOODS, MAX_FENCES } from '../data/animals';
import { BAKE_IDS, RECIPES } from '../data/bakery';
import { CROP_IDS, CROPS, GOLDEN_FACTOR } from '../data/crops';
import { FIND_IDS, FISH, GEM_IDS, INSECTS, SHELLS, TREASURES } from '../data/finds';
import { BOUQUET_IDS, BOUQUETS } from '../data/flowers';
import { FORAGE, FORAGE_IDS, WOOD_PRICE } from '../data/forest';
import { FRUIT, FRUIT_IDS, SEA } from '../data/island';
import { SPRINKLER_PRICE } from '../data/ideas';
import { CRYSTALS } from '../data/snow';
import { STONE_PRICE } from '../data/mountains';
import { nextRandom } from './rng';
import { hasBeen } from './seasons';
import type { BakeId, BouquetId, CropId, CrystalId, FishId, ForageId, FossilId, FruitId, GemId, GoodId, IdeaId, InsectId, PaidSeed, ProductId, SeaId, ShellId, World } from './types';

/** Fences come from the animal store, the rest from the shop. */
export type ShopItem = PaidSeed | 'sprinkler' | 'fence';

export const PRODUCT_IDS: ProductId[] = [...CROP_IDS, ...GOOD_IDS, ...BAKE_IDS, ...BOUQUET_IDS, ...FORAGE_IDS, ...FRUIT_IDS, 'wood', 'stone', ...FIND_IDS];
/** What children save up to make things from: only sold when they choose it. */
const SAVED: ProductId[] = ['wood', 'stone', ...GEM_IDS];
const HARVEST = PRODUCT_IDS.filter((id) => !SAVED.includes(id));
export function sellPrice(id: ProductId): number {
  if (id in RECIPES) return RECIPES[id as BakeId].sellPrice;
  if (id in BOUQUETS) return BOUQUETS[id as BouquetId].sellPrice;
  if (id in FISH) return FISH[id as FishId].sellPrice;
  if (id in INSECTS) return INSECTS[id as InsectId].sellPrice;
  if (id in FORAGE) return FORAGE[id as ForageId].sellPrice;
  if (id in FRUIT) return FRUIT[id as FruitId].sellPrice;
  if (id in SEA) return SEA[id as SeaId].sellPrice;
  if (id === 'wood') return WOOD_PRICE;
  if (id === 'stone') return STONE_PRICE;
  if (id in TREASURES) return TREASURES[id as GemId | FossilId].sellPrice;
  if (id in CRYSTALS) return CRYSTALS[id as CrystalId].sellPrice;
  if (id in SHELLS) return SHELLS[id as ShellId].sellPrice;
  return (id in GOODS ? GOODS[id as GoodId] : CROPS[id as CropId]).sellPrice;
}

/** The bakery opens when the baker lives here, and brings wheat to the shop. */
export const bakeryOpen = (world: World): boolean => world.villagers.some((v) => v.id === 'baker');
const unlocked = (world: World, item: ShopItem): boolean => (item === 'wheat' ? bakeryOpen(world) : item === 'cabbage' ? hasBeen(world, 'winter') : item === 'pineapple' ? world.ideas.includes('boat') : world.ideas.includes(item as IdeaId));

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

const PAID_SEEDS = CROP_IDS.filter((id): id is PaidSeed => id !== 'carrot');
export const isSeed = (item: unknown): item is PaidSeed => PAID_SEEDS.some((id) => id === item);
const halfPrice = (id: PaidSeed): number => Math.ceil(CROPS[id].seedPrice / 2);
/** What it costs today. */
export const priceNow = (world: World, item: ShopItem): number => (isSeed(item) && world.bargain.item === item ? halfPrice(item) : priceOf(item));

/** Seeds that were planted or given away can no longer be brought back cheaply. */
const cheapSeeds = (world: World, id: PaidSeed): number => Math.min(world.bargain.cheap[id] ?? 0, world.seeds[id]);
/** Dear ones go back first; what was bought at half price gives half back. */
export const refundOf = (world: World, item: ShopItem): number => (isSeed(item) && world.seeds[item] > 0 && cheapSeeds(world, item) === world.seeds[item] ? halfPrice(item) : priceOf(item));

/** Another kind of seed every morning, when there is a choice. */
export function newBargain(world: World): void {
  const kinds = shopItems(world).filter(isSeed);
  const others = kinds.filter((id) => id !== world.bargain.item);
  const choice = others.length > 0 ? others : kinds;
  world.bargain.item = choice[Math.floor(nextRandom(world) * choice.length)] ?? null;
}

export const shopItems = (world: World): ShopItem[] => SHOP_ORDER.filter((item) => unlocked(world, item));

/** Whether there are coins and room for one more fence. */
export const canBuyFence = (world: World): boolean => onSale(world, 'fence') && world.coins >= FENCE_PRICE;

const onSale = (world: World, item: ShopItem): boolean =>
  item === 'fence' ? storeOpen(world) && world.fencePieces + world.fences.length < MAX_FENCES : shopItems(world).includes(item);

export function buy(world: World, item: ShopItem): boolean {
  if (!onSale(world, item) || world.coins < priceNow(world, item)) return false;
  world.coins -= priceNow(world, item);
  if (isSeed(item)) world.bargain.cheap[item] = cheapSeeds(world, item) + (world.bargain.item === item ? 1 : 0);
  addStock(world, item, 1);
  return true;
}

export function sellBack(world: World, item: ShopItem): boolean {
  if (stockOf(world, item) < 1) return false;
  world.coins += refundOf(world, item);
  addStock(world, item, -1);
  if (isSeed(item)) world.bargain.cheap[item] = cheapSeeds(world, item);
  return true;
}

const countOf = (world: World, ids: ProductId[]): number =>
  ids.reduce((sum, id) => sum + world.basket[id].normal + world.basket[id].golden, 0);

/** How much there is to sell in one go. */
export const basketCount = (world: World): number => countOf(world, HARVEST);
/** Whether the crate has any use, if only for wood and stone. */
export const anythingToSell = (world: World): boolean => countOf(world, PRODUCT_IDS) > 0;

/** What the whole harvest would earn. */
export const basketValue = (world: World): number =>
  HARVEST.reduce((sum, id) => sum + (world.basket[id].normal + world.basket[id].golden * GOLDEN_FACTOR) * sellPrice(id), 0);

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
  for (const id of HARVEST) world.basket[id] = { normal: 0, golden: 0 };
  world.coins += earned;
  return earned;
}
