import { BAKERY_SPOT, CART_SPOT, CLASS_SPOT, CROSSING, FLOWER_SPOT, MUSEUM_SPOT, PLACES, type Point, SCHOOL_SPOT, SPOTS, STORE_SPOT, TILE, tileCenter, WORKSHOP_SPOT } from '../data/layout';
import { DECORATIONS } from '../data/decorations';
import { GATHERING, STAGE } from '../data/festivals';
import { freeSeat, seatPlace } from './decorations';
import { basketCount } from './economy';
import { canWater, isRipe } from './farming';
import { heartsOf } from './friends';
import { covers, solidAt } from './ground';
import { ENTRANCE, isIndoors, wayThrough } from './house';
import { canBuyIdea } from './ideas';
import { isFree } from './movement';
import { DOORMAT, VISIT_HEARTS } from '../data/house';
import { IDEAS } from '../data/ideas';
import { nextRandom } from './rng';
import { SCHOOL_HOURS } from '../data/school';
import { schoolOpen } from './school';
import { festivalOf } from './seasons';
import { HOUR, STEPS_PER_SECOND } from './time';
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
const WORK: Partial<Record<FriendId, number>> = { newcomer: STORE_SPOT, gardener: CART_SPOT, baker: BAKERY_SPOT, curator: MUSEUM_SPOT, florist: FLOWER_SPOT, teacher: SCHOOL_SPOT, smith: WORKSHOP_SPOT };
const CHAT_DISTANCE = 1.1;
const CHAT_AGAIN = 60 * STEPS_PER_SECOND;
const SEAT_DISTANCE = 7;

/** The village child goes to school by day. */
const atSchool = (world: World, v: Villager): boolean => v.id === 'child' && schoolOpen(world) && world.clock >= SCHOOL_HOURS[0] * HOUR && world.clock < SCHOOL_HOURS[1] * HOUR;

/** The first step of the shortest way along the paths. */
function nextTowards(from: number, to: number): number {
  const cameFrom = new Map<number, number>([[to, to]]);
  for (const spot of cameFrom.keys()) for (const n of SPOTS[spot]!.next) if (!cameFrom.has(n)) cameFrom.set(n, spot);
  return cameFrom.get(from) ?? to;
}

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
  if (atSchool(world, v)) {
    v.spot = nextTowards(v.spot, CLASS_SPOT);
    // Straight on, and then attentively facing the teacher.
    if (goal === SPOTS[CLASS_SPOT]) v.facing = Math.PI / 2;
    else v.waitTicks = 0;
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

const VISIT_TICKS = 90 * STEPS_PER_SECOND;
/** Children outside who are nearer than this might see a villager vanish. */
const SIGHT = 20;
const LIVING_ROOM = { x: 100, z: 1 };
/** Visitors come out beside the door and stroll on from there. */
const OUTSIDE = { x: PLACES.homeDoor.x + 1.1, z: PLACES.homeDoor.z + 0.6 };
const HOME_SPOT = 8;

/** Now and then a good friend drops by while a child is at home. */
function invite(world: World): void {
  if (world.tick % (10 * STEPS_PER_SECOND) !== 0 || world.villagers.some((v) => v.guest > 0)) return;
  if (!world.players.some((p) => isIndoors(p.x)) || nextRandom(world) > 0.2) return;
  const friends = world.villagers.filter((v) => heartsOf(world, v.id) >= VISIT_HEARTS && !v.seat && !world.players.some((p) => Math.hypot(p.x - v.x, p.z - v.z) < SIGHT));
  const v = friends[Math.floor(nextRandom(world) * friends.length)];
  if (!v) return;
  Object.assign(v, { ...ENTRANCE, facing: Math.PI, guest: VISIT_TICKS, waitTicks: 0 });
  const seats = world.decorations.filter((d) => isIndoors(d.gx) && freeSeat(world, d, v));
  if (seats.length > 0) v.seat = freeSeat(world, seats[Math.floor(nextRandom(world) * seats.length)]!, v);
}

function visit(world: World, v: Villager): void {
  const leave = () => Object.assign(v, { ...OUTSIDE, spot: HOME_SPOT, facing: 0, seat: null, guest: 0, waitTicks: 0 });
  // Nobody sees the way out when nobody is home.
  if (!world.players.some((p) => isIndoors(p.x))) return void leave();
  if (v.guest > 1) v.guest--;
  const going = v.guest === 1;
  const seat = !going && v.seat ? seatPlace(world, v.seat) : null;
  if (!seat) v.seat = null;
  const goal = seat ?? (going ? DOORMAT : LIVING_ROOM);
  const child = world.players.find((p) => Math.hypot(p.x - v.x, p.z - v.z) < 1.5);
  const there = v.x === goal.x && v.z === goal.z;
  if (there && going) return void leave();
  if (child && !going && !(there && seat)) {
    v.facing = Math.atan2(child.x - v.x, child.z - v.z);
    return;
  }
  if (there) {
    if (seat) v.facing = seat.facing;
    return;
  }
  const next = wayThrough(world, v, goal, (x, z) => solidAt(world, x, z, 0.2));
  const distance = Math.hypot(next.x - v.x, next.z - v.z);
  if (distance <= STROLL) return void Object.assign(v, { x: next.x, z: next.z });
  v.facing = Math.atan2(next.x - v.x, next.z - v.z);
  v.x += ((next.x - v.x) / distance) * STROLL;
  v.z += ((next.z - v.z) / distance) * STROLL;
}

const AROUND = STAGE.r + 0.7;

/** Whether a villager can walk straight there without touching a building, or what stands on the crossing today. */
function straight(from: Point, to: Point, stage: boolean): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.25);
  for (let i = 1; i <= steps; i++) {
    const [x, z] = [from.x + ((to.x - from.x) * i) / steps, from.z + ((to.z - from.z) * i) / steps];
    if (!isFree(x, z, 0.3) || (stage && Math.hypot(x - STAGE.x, z - STAGE.z) < STAGE.r + 0.3)) return false;
  }
  return true;
}

/** Along the path to the crossing, and then around what stands there. */
function towardsPlace(v: Villager, place: Point): Point {
  if (straight(v, place, true)) return place;
  if (Math.hypot(v.x - STAGE.x, v.z - STAGE.z) > AROUND + STROLL) return STAGE;
  const angle = Math.atan2(v.x - STAGE.x, v.z - STAGE.z);
  const turn = Math.atan2(place.x - STAGE.x, place.z - STAGE.z) - angle;
  const shortest = Math.atan2(Math.sin(turn), Math.cos(turn));
  if (Math.abs(shortest) < 0.1) return place;
  const next = angle + Math.sign(shortest) * 0.1;
  return { x: STAGE.x + Math.sin(next) * AROUND, z: STAGE.z + Math.cos(next) * AROUND };
}

/** On the day of a festival everybody goes to the crossing and stays there. */
function attend(world: World, v: Villager, index: number): void {
  v.seat = null;
  if (v.waitTicks > 0) return void v.waitTicks--;
  const place = GATHERING[index % GATHERING.length]!;
  if (v.x === place.x && v.z === place.z) {
    const child = world.players.find((p) => Math.hypot(p.x - v.x, p.z - v.z) < LOOK_DISTANCE);
    const { x, z } = child ?? STAGE;
    v.facing = Math.atan2(x - v.x, z - v.z);
    // From here everybody strolls off in their own direction tomorrow.
    if (v.spot === CROSSING) {
      const ways = SPOTS[CROSSING]!.next.filter((n) => straight(v, SPOTS[n]!, false));
      v.spot = ways[index % ways.length] ?? CROSSING;
    }
    return;
  }
  const goal = v.spot === CROSSING ? towardsPlace(v, place) : SPOTS[v.spot]!;
  const distance = Math.hypot(goal.x - v.x, goal.z - v.z);
  if (distance <= STROLL) {
    Object.assign(v, { x: goal.x, z: goal.z });
    if (v.spot !== CROSSING) v.spot = nextTowards(v.spot, CROSSING);
    return;
  }
  v.facing = Math.atan2(goal.x - v.x, goal.z - v.z);
  v.x += ((goal.x - v.x) / distance) * STROLL;
  v.z += ((goal.z - v.z) / distance) * STROLL;
}

export function moveVillagers(world: World): void {
  const party = festivalOf(world) !== null;
  if (!party) invite(world);
  world.villagers.forEach((villager, i) => (villager.guest > 0 ? visit(world, villager) : party ? attend(world, villager, i) : moveVillager(world, villager)));
}

const NEW_HOME = { newcomer: { at: PLACES.emptyHouse, spot: 6 }, baker: { at: PLACES.bakery, spot: BAKERY_SPOT }, curator: { at: PLACES.museum, spot: MUSEUM_SPOT }, florist: { at: PLACES.flowerShop, spot: FLOWER_SPOT }, teacher: { at: PLACES.school, spot: SCHOOL_SPOT }, smith: { at: PLACES.workshop, spot: WORKSHOP_SPOT } };

/** Someone new steps outside, with everybody around to say hello. */
export function welcome(world: World, id: keyof typeof NEW_HOME): void {
  const { at: { x, z }, spot } = NEW_HOME[id];
  world.villagers.push({ id, x, z, facing: 0, spot, waitTicks: 0, seat: null, chat: 0, guest: 0 });
  // Rows of places in front of the door, from the middle outwards.
  const places = [1.8, 3.2, 4.6]
    .flatMap((ahead) => [0, -1, 1, -2, 2, -3, 3, -4, 4].map((side) => ({ x: x + side * 1.5, z: z + ahead })))
    .filter((place) => isFree(place.x, place.z, 0.35));
  world.villagers.forEach((villager) => {
    if (villager.guest > 0) return;
    villager.waitTicks = PARTY_TICKS;
    if (villager.id === id) return;
    const place = places.shift();
    if (place) Object.assign(villager, { ...place, spot, seat: null, guest: 0, facing: Math.atan2(x - place.x, z - place.z) });
  });
}
