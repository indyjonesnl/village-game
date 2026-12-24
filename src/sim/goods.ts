import { FLOWERS } from '../data/flowers';
import type { FlowerId, Good, World } from './types';

export const isFlower = (id: Good['id']): id is FlowerId => id in FLOWERS;

/** Puts what an animal brought where it belongs: a flower is there to plant, the rest goes in the basket. */
export function stash(world: World, { id, golden }: Pick<Good, 'id' | 'golden'>): void {
  if (isFlower(id)) world.flowerSeeds[id]++;
  else world.basket[id][golden ? 'golden' : 'normal']++;
}
