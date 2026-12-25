import { type Idea, IDEAS } from '../data/ideas';
import type { IdeaId, Pack, World } from './types';
import { FIELD_IDEAS, FIELD_PARTS } from './world';

export type IdeaStatus = 'owned' | 'full' | 'filling' | 'silhouette' | 'hidden';

export function ideaById(id: IdeaId): Idea {
  const idea = IDEAS.find((candidate) => candidate.id === id);
  if (!idea) throw new Error(`Unknown idea ${id}`);
  return idea;
}

export function ideaStatus(world: World, id: IdeaId): IdeaStatus {
  if (world.ideas.includes(id)) return 'owned';
  const idea = ideaById(id);
  if (idea.needs === null || world.ideas.includes(idea.needs)) {
    return world.deeds[idea.deed] >= idea.count ? 'full' : 'filling';
  }
  const before = ideaStatus(world, idea.needs);
  return before === 'full' || before === 'filling' ? 'silhouette' : 'hidden';
}

/** What is still missing in its piggy bank. */
export const leftToPay = (world: World, id: IdeaId): number => Math.max(0, ideaById(id).coins - (world.savings[id] ?? 0));

/** Whether this child could finish it now. */
export const canBuyIdea = (world: World, pack: Pack, id: IdeaId): boolean => ideaStatus(world, id) === 'full' && pack.coins >= leftToPay(world, id);

export const canPayIdea = (world: World, pack: Pack, id: IdeaId): boolean => ideaStatus(world, id) === 'full' && (pack.coins > 0 || leftToPay(world, id) === 0);

/** Puts some coins in the piggy bank of an idea. Anybody may, over many days; once it is full, the idea is there. */
export function payIdea(world: World, pack: Pack, id: IdeaId): { coins: number; done: boolean } | null {
  if (!canPayIdea(world, pack, id)) return null;
  const handful = Math.max(5, Math.ceil(ideaById(id).coins / 10));
  const coins = Math.min(handful, leftToPay(world, id), pack.coins);
  pack.coins -= coins;
  world.savings[id] = (world.savings[id] ?? 0) + coins;
  if (leftToPay(world, id) > 0) return { coins, done: false };
  delete world.savings[id];
  world.ideas.push(id);
  const field = FIELD_IDEAS.find((part) => part === id);
  if (field) world.tiles.push(...FIELD_PARTS[field]());
  if (id === 'sprinkler') pack.sprinklers++;
  return { coins, done: true };
}
