import { BAKE_IDS, RECIPES } from '../data/bakery';
import { CROP_IDS, GOLDEN_FACTOR } from '../data/crops';
import { DECORATIONS, SHOP_DECOS } from '../data/decorations';
import { FRIEND_IDS, HEART_POINTS, HELP_HEARTS, isFavourite, MATERIALS_GIVEN, MAX_HEARTS, POINTS, PRESENT_PRICE, SEEDS_GIVEN, SURPRISE_COINS, WATERED } from '../data/friends';
import { addFind, randomShell } from './beach';
import { FORAGE_IDS } from '../data/forest';
import { FRUIT_IDS } from '../data/island';
import { forestOpen } from './forest';
import { stash } from './goods';
import { islandOpen } from './island';
import { inBasket } from './bakery';
import { flowerShopOpen } from './economy';
import { craftDay } from './school';
import { bakeryOpen, sellPrice, shopItems } from './economy';
import { water } from './farming';
import { ownerPack, playingPacks } from './packs';
import { nextRandom } from './rng';
import type { DecoKind, FriendId, Pack, PaidSeed, ProductId, ShellId, World } from './types';

/** Pictures of what friends did this morning. */
export type Help = PaidSeed | 'can' | 'basket' | 'coin' | 'chicken' | 'bread' | 'redFlower' | 'wood' | ShellId | DecoKind;

export const heartsOf = (world: World, id: FriendId): number => Math.floor(world.friends[id].points / HEART_POINTS);

/** Whether someone lives here and is a good (0) or the best (1) of friends. */
export const helps = (world: World, id: FriendId, level: 0 | 1): boolean =>
  world.villagers.some((v) => v.id === id) && heartsOf(world, id) >= HELP_HEARTS[level];

/** Returns every heart that was reached. */
export function addPoints(world: World, id: FriendId, points: number): number[] {
  const friend = world.friends[id];
  const before = heartsOf(world, id);
  friend.points = Math.min(MAX_HEARTS * HEART_POINTS, friend.points + points);
  const reached = Array.from({ length: heartsOf(world, id) - before }, (_, i) => before + i + 1);
  world.deeds.hearts += reached.length;
  return reached;
}

/** Ordinary ones go first, golden ones only when nothing else is left. Returns how many were golden, or null without enough. */
function take(pack: Pack, item: ProductId, count: number): number | null {
  const pile = pack.basket[item];
  if (inBasket(pack, item) < count) return null;
  const normal = Math.min(pile.normal, count);
  pile.normal -= normal;
  pile.golden -= count - normal;
  return count - normal;
}

/** Gives one thing, once a day. Returns the points it was worth, or 0 when it could not be given. */
export function giveGift(world: World, pack: Pack, id: FriendId, item: ProductId): number {
  const friend = world.friends[id];
  const golden = friend.gifted ? null : take(pack, item, 1);
  if (golden === null) return 0;
  friend.gifted = true;
  return POINTS.gift + (item in RECIPES ? POINTS.baked : 0) + (isFavourite(id, item) ? POINTS.favourite : 0) + (golden ? POINTS.golden : 0);
}

const pick = <T>(world: World, list: readonly T[]): T => list[Math.floor(nextRandom(world) * list.length)]!;
const seedsOnSale = (world: World) => shopItems(world).filter((item): item is PaidSeed => item !== 'sprinkler' && item !== 'fence');

/** The same for everybody who gets some. */
function giveSeeds(world: World, packs: Pack[]): PaidSeed | null {
  const kinds = seedsOnSale(world);
  if (kinds.length === 0) return null;
  const seed = pick(world, kinds);
  for (const pack of packs) pack.seeds[seed] += SEEDS_GIVEN;
  return seed;
}

function givePiece(world: World, pack: Pack): DecoKind {
  const piece = pick(world, SHOP_DECOS.filter((kind) => DECORATIONS[kind].price <= PRESENT_PRICE));
  pack.decoBox[piece]++;
  return piece;
}

/** Hands over what was wished for: worth its price at the crate, and a present on top. */
export function grantWish(world: World, pack: Pack, id: FriendId): { coins: number; present: PaidSeed | DecoKind } | null {
  const { wish } = world.friends[id];
  const golden = wish && take(pack, wish.item, wish.count);
  if (!wish || golden === null) return null;
  world.friends[id].wish = null;
  const coins = sellPrice(wish.item) * (wish.count + golden * (GOLDEN_FACTOR - 1));
  pack.coins += coins;
  const seed = nextRandom(world) < 0.5 ? giveSeeds(world, [pack]) : null;
  if (seed) return { coins, present: seed };
  return { coins, present: givePiece(world, pack) };
}

/** What the children can grow, find or have baked by now. */
function possible(world: World, id: FriendId): ProductId[] {
  const seeds = seedsOnSale(world);
  const raw: ProductId[] = CROP_IDS.filter((crop) => crop === 'carrot' || seeds.includes(crop));
  if (world.animals.some((a) => a.kind === 'chicken')) raw.push('egg');
  if (world.animals.some((a) => a.kind === 'bunny')) raw.push('wool');
  if (forestOpen(world)) raw.push(...FORAGE_IDS);
  if (islandOpen(world)) raw.push(...FRUIT_IDS);
  if (flowerShopOpen(world) && id !== 'florist') raw.push('bouquet');
  if (!bakeryOpen(world) || id === 'baker') return raw;
  return [...raw, ...BAKE_IDS.filter((bake) => Object.keys(RECIPES[bake].needs).every((part) => raw.includes(part as ProductId)))];
}

function newWish(world: World, id: FriendId) {
  const item = pick(world, possible(world, id));
  const price = sellPrice(item);
  const crop = CROP_IDS.some((known) => known === item);
  return { item, count: !crop ? 1 : price <= 12 ? 4 : price <= 25 ? 3 : price <= 60 ? 2 : 1 };
}

/** A new day: friends lend a hand, and everybody has a wish. */
export function friendsMorning(world: World): Help[] {
  const done: Help[] = [];
  const packs = playingPacks(world);
  if (helps(world, 'shopkeeper', 0)) {
    const seed = giveSeeds(world, packs);
    if (seed) done.push(seed);
  }
  if (helps(world, 'gardener', 0)) {
    // Ideas fill up by what the children do themselves.
    const { water: before } = world.deeds;
    let left: number = WATERED[helps(world, 'gardener', 1) ? 1 : 0];
    for (let i = 0; i < world.tiles.length && left > 0; i++) if (water(world, i)) left--;
    if (world.deeds.water > before) done.push('can');
    world.deeds.water = before;
  }
  if (helps(world, 'child', 0) && world.goods.length > 0) {
    for (const good of world.goods) stash(ownerPack(world, good, packs[0]!), good);
    world.goods = [];
    done.push('basket');
  }
  if (helps(world, 'child', 1)) {
    for (const pack of packs) pack.coins += SURPRISE_COINS;
    done.push('coin');
  }
  if (helps(world, 'newcomer', 0) && world.animals.length > 0) {
    for (const animal of world.animals) animal.fed = 1;
    done.push('chicken');
  }
  if (world.animals.length > 0 && world.decorations.some((d) => d.kind === 'feeder')) {
    for (const animal of world.animals) animal.fed = 2;
    done.push('feeder');
  }
  if (helps(world, 'smith', 0)) {
    // A present, so it does not count as collected by hand.
    for (const pack of packs) for (const id of ['wood', 'stone'] as const) pack.basket[id].normal += MATERIALS_GIVEN[helps(world, 'smith', 1) ? 1 : 0];
    done.push('wood');
  }
  if (helps(world, 'baker', 0)) {
    for (const pack of packs) pack.basket.bread.normal++;
    done.push('bread');
  }
  if (helps(world, 'curator', 0)) {
    const shell = randomShell(world);
    for (const pack of packs) addFind(world, pack, shell, false);
    done.push(shell);
  }
  if (helps(world, 'florist', 0) && world.flowers.length > 0) {
    for (const flower of world.flowers) flower.wet = true;
    done.push('redFlower');
  }
  if (helps(world, 'teacher', 0) && craftDay(world)) done.push(...packs.map((pack) => givePiece(world, pack)));
  for (const id of FRIEND_IDS) {
    const friend = world.friends[id];
    friend.hello = friend.gifted = friend.treated = false;
    if (!friend.wish && world.villagers.some((v) => v.id === id)) friend.wish = newWish(world, id);
  }
  return [...new Set(done)];
}
