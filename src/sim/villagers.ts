import { BAKERY_SPOT, CART_SPOT, PLACES, SPOTS, STORE_SPOT, TILE, tileCenter } from '../data/layout';
import { DECORATIONS } from '../data/decorations';
import { freeSeat, seatPlace } from './decorations';
import { basketCount } from './economy';
import { canWater, isRipe } from './farming';
import { covers } from './ground';
import { canBuyIdea } from './ideas';
import { isFree } from './movement';
import { IDEAS } from '../data/ideas';
import { nextRandom } from './rng';
import { STEPS_PER_SECOND } from './time';
import type { FriendId, Villager, World } from './types';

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

/** Who looks after which counter. */
const WORK: Partial<Record<FriendId, number>> = { newcomer: STORE_SPOT, gardener: CART_SPOT, baker: BAKERY_SPOT };
const CHAT_DISTANCE = 1.1;
const CHAT_AGAIN = 60 * STEPS_PER_SECOND;
const SEAT_DISTANCE = 7;

/** Sometimes: a free bench or picnic table that can be reached in a straight line. */
function nearbySeat(world: World, v: Villager): Villager['seat'] {
  const pieces = world.decorations.filter((d) => (d.kind === 'bench' || d.kind === 'picnicTable') && Math.hypot(d.gx - v.x, d.gz - v.z) < SEAT_DISTANCE);
  // Company is hard to resist.
  const company = pieces.find((d) => world.villagers.some((o) => o !== v && o.seat?.id === d.id));
  if (pieces.length === 0 || nextRandom(world) > (company ? 0.8 : 0.4)) return null;
  const piece = company ?? pieces[Math.floor(nextRandom(world) * pieces.length)]!;
  const seat = freeSeat(world, piece, v);
  if (!seat) return null;
  const to = seatPlace(world, seat)!;
  for (let t = 0; t <= 1; t += 0.04) {
    const [x, z] = [v.x + (to.x - v.x) * t, v.z + (to.z - v.z) * t];
    const blocked =
      !isFree(x, z, 0.35) ||
      world.fences.some((f) => Math.abs(f.gx - x) < 0.7 && Math.abs(f.gz - z) < 0.7) ||
      world.decorations.some((d) => d !== piece && DECORATIONS[d.kind].solid && covers(d, x, z, 0.25)) ||
      world.tiles.some((tile) => Math.max(Math.abs(tileCenter(tile).x - x), Math.abs(tileCenter(tile).z - z)) < TILE / 2 + 0.2);
    if (blocked) return null;
  }
  return seat;
}

/** Two villagers who meet stop, look at each other and talk for a while. */
function meet(world: World, v: Villager): boolean {
  const other = world.villagers.find((o) => o !== v && !o.seat && o.chat === 0 && Math.hypot(o.x - v.x, o.z - v.z) < CHAT_DISTANCE);
  if (v.chat > 0 || v.seat || !other) return false;
  const ticks = Math.round((6 + nextRandom(world) * 6) * STEPS_PER_SECOND);
  for (const [one, two] of [[v, other], [other, v]] as const) {
    one.waitTicks = Math.max(one.waitTicks, ticks);
    one.chat = ticks + CHAT_AGAIN;
    one.facing = Math.atan2(two.x - one.x, two.z - one.z);
  }
  return true;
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
  if (v.chat > 0) v.chat--;
  const seat = v.seat && seatPlace(world, v.seat);
  if (!seat) v.seat = null;
  const seated = !!seat && v.x === seat.x && v.z === seat.z;
  if (near < STOP_DISTANCE) {
    if (!seated) v.facing = towards;
    return;
  }
  if (v.waitTicks > 0) {
    v.waitTicks--;
    if (near < LOOK_DISTANCE && !seated) v.facing = towards;
    return;
  }
  if (seated) v.seat = null;
  const spot = SPOTS[v.spot]!;
  const goal = (v.seat && seat) || spot;
  if (meet(world, v)) return;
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
  if (v.seat && seat) {
    v.facing = seat.facing;
    v.waitTicks *= 4;
    return;
  }
  const work = WORK[v.id];
  if (v.spot === work) v.waitTicks *= 4;
  v.seat = nearbySeat(world, v);
  if (v.seat) return;
  v.spot = spot.next[Math.floor(nextRandom(world) * spot.next.length)]!;
  // Often towards somebody else.
  const visit = spot.next.find((n) => world.villagers.some((o) => o !== v && o.spot === n));
  if (visit !== undefined && nextRandom(world) < 0.4) v.spot = visit;
  if (work !== undefined && spot.next.includes(work)) v.spot = work;
}

export function moveVillagers(world: World): void {
  for (const villager of world.villagers) moveVillager(world, villager);
}

const NEW_HOME = { newcomer: { at: PLACES.emptyHouse, spot: 6 }, baker: { at: PLACES.bakery, spot: BAKERY_SPOT } };

/** Someone new steps outside, with everybody around to say hello. */
export function welcome(world: World, id: keyof typeof NEW_HOME): void {
  const { at: { x, z }, spot } = NEW_HOME[id];
  world.villagers.push({ id, x, z, facing: 0, spot, waitTicks: 0, seat: null, chat: 0 });
  world.villagers.forEach((villager, i) => {
    villager.waitTicks = PARTY_TICKS;
    if (villager.id === id) return;
    const side = (i - 1) * 1.5;
    Object.assign(villager, { x: x + side, z: z + 1.8, spot, seat: null, facing: Math.atan2(-side, -1.8) });
  });
}
