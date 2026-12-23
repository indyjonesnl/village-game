import { MAX_OVENS, RECIPES } from '../data/bakery';
import { HOUR } from './time';
import type { BakeId, ProductId, World } from './types';

export { bakeryOpen } from './economy';

const ingredients = (id: BakeId) => Object.entries(RECIPES[id].needs) as [ProductId, number][];

export const inBasket = (world: World, id: ProductId): number => world.basket[id].normal + world.basket[id].golden;

export const canBake = (world: World, id: BakeId): boolean =>
  world.oven.length < MAX_OVENS && ingredients(id).every(([part, count]) => inBasket(world, part) >= count);

/** Uses a single golden ingredient when there is one, which makes the whole bake golden. More gold only goes in when nothing else is left. */
export function bake(world: World, id: BakeId): boolean {
  if (!canBake(world, id)) return false;
  let golden = false;
  for (const [part, count] of ingredients(id)) {
    const pile = world.basket[part];
    const gold = Math.max(!golden && pile.golden > 0 ? 1 : 0, count - pile.normal);
    pile.golden -= gold;
    pile.normal -= count - gold;
    golden ||= gold > 0;
  }
  world.oven.push({ id, golden, ticks: RECIPES[id].hours * HOUR });
  return true;
}

/** One step of baking. Returns what has just become ready. */
export function runOven(world: World): BakeId[] {
  return world.oven.flatMap((item) => (item.ticks > 0 && --item.ticks === 0 ? [item.id] : []));
}

export const somethingReady = (world: World): boolean => world.oven.some((item) => item.ticks === 0);

/** Puts everything that is ready in the basket. */
export function takeBakes(world: World): { items: BakeId[]; golden: boolean } {
  const ready = world.oven.filter((item) => item.ticks === 0);
  world.oven = world.oven.filter((item) => item.ticks > 0);
  for (const { id, golden } of ready) world.basket[id][golden ? 'golden' : 'normal']++;
  return { items: ready.map((item) => item.id), golden: ready.some((item) => item.golden) };
}
