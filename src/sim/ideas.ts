import { type Idea, IDEAS } from '../data/ideas';
import type { IdeaId, World } from './types';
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

export const canBuyIdea = (world: World, id: IdeaId): boolean =>
  ideaStatus(world, id) === 'full' && world.coins >= ideaById(id).coins;

export function buyIdea(world: World, id: IdeaId): boolean {
  if (!canBuyIdea(world, id)) return false;
  world.coins -= ideaById(id).coins;
  world.ideas.push(id);
  const field = FIELD_IDEAS.find((part) => part === id);
  if (field) world.tiles.push(...FIELD_PARTS[field]());
  if (id === 'sprinkler') world.sprinklers++;
  return true;
}
