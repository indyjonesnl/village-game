import { PLACES, SPOTS } from '../data/layout';
import { basketCount } from './economy';
import { canWater, isRipe } from './farming';
import { canBuyIdea } from './ideas';
import { IDEAS } from '../data/ideas';
import { nextRandom } from './rng';
import { STEPS_PER_SECOND } from './time';
import type { Villager, World } from './types';

export type Hint = 'ideas' | 'harvest' | 'water' | 'sell' | 'plant' | 'enjoy';

const STROLL = 1.2 / STEPS_PER_SECOND;
const STOP_DISTANCE = 2;
const LOOK_DISTANCE = 3;

/** The most useful thing to do right now. */
export function hintFor(world: World): Hint {
  if (IDEAS.some((idea) => canBuyIdea(world, idea.id))) return 'ideas';
  if (world.tiles.some((t) => t.crop && isRipe(t.crop))) return 'harvest';
  if (world.tiles.some((_, i) => canWater(world, i))) return 'water';
  if (basketCount(world) > 0) return 'sell';
  if (world.tiles.some((t) => !t.crop && !t.sprinkler)) return 'plant';
  return 'enjoy';
}

function moveVillager(world: World, v: Villager): void {
  let near = Infinity;
  let towards = 0;
  for (const player of world.players) {
    const distance = Math.hypot(player.x - v.x, player.z - v.z);
    if (distance >= near) continue;
    near = distance;
    towards = Math.atan2(player.x - v.x, player.z - v.z);
  }
  if (near < STOP_DISTANCE) {
    v.facing = towards;
    return;
  }
  const goal = SPOTS[v.spot]!;
  const dx = goal.x - v.x;
  const dz = goal.z - v.z;
  const distance = Math.hypot(dx, dz);
  if (distance > STROLL) {
    v.x += (dx / distance) * STROLL;
    v.z += (dz / distance) * STROLL;
    v.facing = Math.atan2(dx, dz);
    if (distance <= STROLL * 2) v.waitTicks = Math.round((3 + nextRandom(world) * 5) * STEPS_PER_SECOND);
    return;
  }
  v.x = goal.x;
  v.z = goal.z;
  if (near < LOOK_DISTANCE) v.facing = towards;
  if (v.waitTicks > 0) v.waitTicks--;
  else v.spot = goal.next[Math.floor(nextRandom(world) * goal.next.length)]!;
}

export function moveVillagers(world: World): void {
  for (const villager of world.villagers) moveVillager(world, villager);
}

export function welcomeNewcomer(world: World): void {
  world.villagers.push({ id: 'newcomer', ...PLACES.emptyHouse, facing: 0, spot: 6, waitTicks: 0 });
}
