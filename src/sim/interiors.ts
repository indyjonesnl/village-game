import { BACK, BAKE_TABLES, FRONT, INTERIOR_IDS, INTERIORS, type InteriorId } from '../data/interiors';
import type { Area } from './movement';
import { packOf, playingPacks } from './packs';
import { regionOf } from './regions';
import type { BakeId, FriendId, Player, World } from './types';

const area = (place: InteriorId): Area => {
  const { x0, x1, boxes } = INTERIORS[place];
  return {
    obstacles: boxes.map((box) => ({ kind: 'box' as const, ...box })),
    keepIn: (x, z, radius) => ({ x: Math.max(x0 + radius, Math.min(x1 - radius, x)), z: Math.max(BACK + radius, Math.min(FRONT - radius, z)) }),
  };
};
export const INTERIOR_AREAS = Object.fromEntries(INTERIOR_IDS.map((place) => [place, area(place)])) as Record<InteriorId, Area>;

export const occupied = (world: World, place: InteriorId): boolean => world.players.some((p) => regionOf(p.x) === place);

export const goIn = (player: Player, place: InteriorId): void => void Object.assign(player, INTERIORS[place].entrance, { facing: Math.PI, hopTicks: 0 });

export function goOut(player: Player, place: InteriorId): void {
  const { x, z } = INTERIORS[place].door;
  Object.assign(player, { x, z: z + 1, facing: 0, hopTicks: 0 });
}

/** The table a child stands at in the bakery, or -1. */
export function tableOf(player: Player): number {
  if (regionOf(player.x) !== 'bakery') return -1;
  const away = BAKE_TABLES.map(({ x, z }) => Math.hypot(player.x - x, player.z - z));
  const nearest = away.indexOf(Math.min(...away));
  return away[nearest]! < 2.2 ? nearest : -1;
}

/** Something to eat at a table. Golden ones are kept. Returns who sits there too and has not eaten with a child today. */
export function eatTreat(world: World, player: Player, id: BakeId): { table: number; company: FriendId[] } | null {
  const table = tableOf(player);
  const { basket } = packOf(world, player);
  if (table < 0 || !(basket[id]?.normal > 0)) return null;
  basket[id].normal--;
  const company = world.villagers.filter(({ id: friend, x, z, visit }) => visit?.place === 'bakery' && visit.as === 'guest' && x === visit.x && z === visit.z && !world.friends[friend].treated).map((v) => v.id);
  for (const friend of company) world.friends[friend].treated = true;
  return { table, company };
}

/** Visitors leave a coin for every two finds on show. The box waits until it is emptied. */
export const fillDonations = (world: World): void => void (world.donations += Math.floor(world.given.length / 2));

/** The museum is everybody's, so everybody gets them. */
export function emptyDonations(world: World): number {
  const coins = world.donations;
  for (const pack of playingPacks(world)) pack.coins += coins;
  world.donations = 0;
  return coins;
}
