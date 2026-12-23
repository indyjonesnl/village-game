import { PLACES, SPOTS, STORE_SPOT } from '../data/layout';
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
const PARTY_TICKS = 10 * STEPS_PER_SECOND;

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
  if (v.waitTicks > 0) {
    v.waitTicks--;
    if (near < LOOK_DISTANCE) v.facing = towards;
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
    return;
  }
  v.x = goal.x;
  v.z = goal.z;
  v.waitTicks = Math.round((3 + nextRandom(world) * 5) * STEPS_PER_SECOND);
  if (v.id === 'newcomer' && v.spot === STORE_SPOT) v.waitTicks *= 4;
  v.spot = goal.next[Math.floor(nextRandom(world) * goal.next.length)]!;
  if (v.id === 'newcomer' && goal.next.includes(STORE_SPOT)) v.spot = STORE_SPOT;
}

export function moveVillagers(world: World): void {
  for (const villager of world.villagers) moveVillager(world, villager);
}

/** The newcomer steps outside, with everybody around to say hello. */
export function welcomeNewcomer(world: World): void {
  const { x, z } = PLACES.emptyHouse;
  world.villagers.push({ id: 'newcomer', x, z, facing: 0, spot: 6, waitTicks: 0 });
  world.villagers.forEach((villager, i) => {
    villager.waitTicks = PARTY_TICKS;
    if (villager.id === 'newcomer') return;
    const side = (i - 1) * 1.5;
    Object.assign(villager, { x: x + side, z: z + 1.8, spot: 6, facing: Math.atan2(-side, -1.8) });
  });
}
