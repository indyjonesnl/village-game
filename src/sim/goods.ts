import { FLOWERS } from '../data/flowers';
import type { FlowerId, Good, Pack } from './types';

export const isFlower = (id: Good['id']): id is FlowerId => id in FLOWERS;

/** Puts what an animal brought where it belongs: a flower is there to plant, the rest goes in the basket. */
export function stash(pack: Pack, { id, golden }: Pick<Good, 'id' | 'golden'>): void {
  if (isFlower(id)) pack.flowerSeeds[id]++;
  else pack.basket[id][golden ? 'golden' : 'normal']++;
}
