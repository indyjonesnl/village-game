import { BACK, FRONT, INTERIORS, type InteriorId } from '../data/interiors';
import type { Area } from './movement';
import { regionOf } from './regions';
import type { Player, World } from './types';

const area = (place: InteriorId): Area => {
  const { x0, x1, boxes } = INTERIORS[place];
  return {
    obstacles: boxes.map((box) => ({ kind: 'box' as const, ...box })),
    keepIn: (x, z, radius) => ({ x: Math.max(x0 + radius, Math.min(x1 - radius, x)), z: Math.max(BACK + radius, Math.min(FRONT - radius, z)) }),
  };
};
export const MUSEUM_AREA = area('museum');
export const SCHOOL_AREA = area('school');

export const occupied = (world: World, place: InteriorId): boolean => world.players.some((p) => regionOf(p.x) === place);

export const goIn = (player: Player, place: InteriorId): void => void Object.assign(player, INTERIORS[place].entrance, { facing: Math.PI, hopTicks: 0 });

export function goOut(player: Player, place: InteriorId): void {
  const { x, z } = INTERIORS[place].door;
  Object.assign(player, { x, z: z + 1, facing: 0, hopTicks: 0 });
}

/** Visitors leave a coin for every two finds on show. The box waits until it is emptied. */
export const fillDonations = (world: World): void => void (world.donations += Math.floor(world.given.length / 2));

export function emptyDonations(world: World): number {
  const coins = world.donations;
  world.coins += coins;
  world.donations = 0;
  return coins;
}
