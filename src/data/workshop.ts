import type { CraftId } from '../sim/types';

export interface CraftInfo {
  wood: number;
  stone: number;
  /** Any kind; the cheapest are used first. */
  gems: number;
  coins: number;
}

/** What the smith makes. Two mornings of collecting are always enough for one. */
export const CRAFTS: Record<CraftId, CraftInfo> = {
  bigSprinkler: { wood: 2, stone: 8, gems: 1, coins: 150 },
  feeder: { wood: 8, stone: 4, gems: 0, coins: 120 },
  collectCart: { wood: 10, stone: 6, gems: 1, coins: 200 },
  birdhouse: { wood: 3, stone: 0, gems: 0, coins: 15 },
  logBench: { wood: 4, stone: 0, gems: 0, coins: 20 },
  gemLamp: { wood: 0, stone: 4, gems: 1, coins: 40 },
  windmill: { wood: 6, stone: 4, gems: 0, coins: 40 },
  well: { wood: 3, stone: 8, gems: 0, coins: 40 },
  playhouse: { wood: 12, stone: 6, gems: 0, coins: 80 },
};
export const CRAFT_IDS = Object.keys(CRAFTS) as CraftId[];
/** One of these does all the work, so there is never a second. */
export const HELPERS: CraftId[] = ['feeder', 'collectCart'];
