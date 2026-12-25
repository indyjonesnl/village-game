import { canBuyIdea, payIdea } from './ideas';
import { packOf } from './packs';
import { type GameEvent, step } from './step';
import type { Avatar, IdeaId, Pack, World } from './types';

/** A plain character for tests. */
export const testAvatar = (id: string): Avatar => ({
  id, name: '', skin: 0, face: 0, hair: 0, hairColor: 0, top: 0, topColor: 0,
  bottom: 0, bottomColor: 0, shoes: 0, shoesColor: 0, hat: null, extra: null, emblem: 0, color: 0,
});

/** The pack of whoever plays first, or the chest while nobody does. */
export const mine = (world: World): Pack => (world.players[0] ? packOf(world, world.players[0]) : world.chest);

/** Pays for a whole idea at once. */
export function buyIdea(world: World, pack: Pack, id: IdeaId): boolean {
  if (!canBuyIdea(world, pack, id)) return false;
  while (!payIdea(world, pack, id)!.done);
  return true;
}

/** The first child pays for an idea until it is there, or as far as their coins go. Returns the last news. */
export function payFor(world: World, id: IdeaId): GameEvent[] {
  for (;;) {
    const events = step(world, [{ type: 'payIdea', slot: 0, id }]);
    if (!events.some((e) => e.type === 'ideaPaid')) return events;
  }
}
