import { CRYSTAL_IDS, GOLDEN_FIND } from '../data/finds';
import type { Point } from '../data/layout';
import { BALL, BALL_STARTS, CRYSTALS, HOLE, LAKE, MAX_CRYSTALS, RIDE_COINS, RUN, SLEDGE_STAND, SNOW_GATE, SNOW_OBSTACLES, SNOWMAN_SPOTS, SPRING, STAR_COINS, STARS, VALLEY } from '../data/snow';
import { addFind, type Found, pickFind } from './beach';
import { solidAt } from './ground';
import { move } from './house';
import { type Area, freeIn, PLAYER_RADIUS } from './movement';
import { packOf } from './packs';
import { regionOf } from './regions';
import { nextRandom } from './rng';
import { STEPS_PER_SECOND } from './time';
import type { Player, Slot, World } from './types';
import { newBalls } from './world';

export const snowOpen = (world: World): boolean => world.ideas.includes('cableCar');

const clamp = (value: number, from: number, to: number) => Math.max(from, Math.min(value, to));
const near = (a: Point, b: Point, distance: number) => Math.hypot(a.x - b.x, a.z - b.z) < distance;

export const SNOW: Area = {
  obstacles: SNOW_OBSTACLES,
  keepIn: (x, z, radius) => ({ x: clamp(x, VALLEY.x0 + radius, VALLEY.x1 - radius), z: clamp(z, VALLEY.z0 + radius, VALLEY.z1 - radius) }),
};
/** The trees on the hill never stop a sledge, so they are not in the way here. */
export const HILL: Area = {
  obstacles: [],
  keepIn: (x, z, radius) => ({ x: clamp(x, RUN.x0 + radius, RUN.x1 - radius), z: clamp(z, RUN.end - 9, RUN.start + 9) }),
};

export const onIce = (x: number, z: number): boolean => near({ x, z }, LAKE, LAKE.r);
export const inSpring = (x: number, z: number): boolean => near({ x, z }, SPRING, SPRING.r);
export const inHole = (x: number, z: number): boolean => near({ x, z }, HOLE, HOLE.r - 0.05);

/** Whether things can stand here: open snow, away from everything there is to do. */
export const isValley = (x: number, z: number): boolean => {
  const at = { x, z };
  return (
    freeIn(SNOW, x, z, 0.45) &&
    !near(at, LAKE, LAKE.r + 0.6) &&
    !near(at, SPRING, SPRING.r + 0.6) &&
    !near(at, SNOW_GATE, 2.6) &&
    !near(at, SLEDGE_STAND, 2.4) &&
    !SNOWMAN_SPOTS.some((spot) => near(at, spot, 2)) &&
    !BALL_STARTS.some((ball) => near(at, ball, 1.2))
  );
};

// --- Every morning ---------------------------------------------------------

/** Fresh crystals and two small snowballs. */
export function snowMorning(world: World): void {
  world.snowballs = newBalls();
  if (!snowOpen(world)) return;
  for (let tries = 0; tries < 80 && world.crystals.length < MAX_CRYSTALS; tries++) {
    const at = { x: VALLEY.x0 + 1 + nextRandom(world) * (VALLEY.x1 - VALLEY.x0 - 2), z: VALLEY.z0 + 1 + nextRandom(world) * (VALLEY.z1 - VALLEY.z0 - 2) };
    if (!freeIn(SNOW, at.x, at.z, 0.5) || inSpring(at.x, at.z) || solidAt(world, at.x, at.z, 0.6) || world.crystals.some((c) => near(c, at, 2))) continue;
    const id = randomCrystal(world);
    world.crystals.push({ id, golden: world.found.includes(id) && nextRandom(world) < GOLDEN_FIND.shell, ...at });
  }
}

const randomCrystal = (world: World) => pickFind(world, CRYSTAL_IDS, (id) => CRYSTALS[id].sellPrice);

/** Picks up the crystals at the players' feet. */
export function collectCrystals(world: World): (Found & Point & { slot: Slot })[] {
  const found: (Found & Point & { slot: Slot })[] = [];
  world.crystals = world.crystals.filter(({ id, golden, x, z }) => {
    const player = world.players.find((p) => near(p, { x, z }, 0.9));
    if (player) found.push({ slot: player.slot, ...addFind(world, packOf(world, player), id, golden), x, z });
    return !player;
  });
  return found;
}

// --- Sledging --------------------------------------------------------------

type SnowEvent =
  | { type: 'gotStar' | 'bumped'; slot: Slot; x: number; z: number }
  | { type: 'slid'; slot: Slot; stars: number; coins: number }
  | { type: 'snowballStuck' | 'snowmanMade'; slot: Slot; spot: number; x: number; z: number }
  | { type: 'bathed'; slot: Slot; animal: number }
  | ({ type: 'found'; slot: Slot } & Found & Point);

export function startRide(world: World, player: Player): void {
  const course = Math.floor(nextRandom(world) * STARS.length);
  const x = (RUN.x0 + RUN.x1) / 2 + (player.slot === 0 ? -1.2 : 1.2);
  Object.assign(player, { x, z: RUN.start, facing: Math.PI, hopTicks: 0, sledge: { course, stars: [], bump: -1, slow: 0, leanX: 0, leanZ: 0 } });
}

/** Leaning steers; the hill does the rest. */
export function lean(player: Player, x: number, z: number): void {
  Object.assign(player.sledge!, { leanX: clamp(x, -1, 1), leanZ: clamp(z, -1, 1) });
}

const SPEED = { usual: 5.5, fast: 8, careful: 3.6, bumped: 2.2, sideways: 4 };

/** One step down the hill. Trees only slow it down for a moment. */
export function ride(world: World, player: Player): SnowEvent[] {
  const { sledge, slot } = player;
  if (!sledge) return [];
  const events: SnowEvent[] = [];
  const forward = sledge.slow > 0 ? SPEED.bumped : sledge.leanZ < -0.3 ? SPEED.fast : sledge.leanZ > 0.3 ? SPEED.careful : SPEED.usual;
  let sideways = (sledge.leanX * SPEED.sideways) / STEPS_PER_SECOND;
  if (sledge.slow > 0) sledge.slow--;
  const tree = RUN.trees.findIndex((t) => near(t, player, 0.95));
  if (tree >= 0 && player.hopTicks === 0) {
    const { x, z } = RUN.trees[tree]!;
    // Around the tree, not through it.
    sideways = player.x < x ? -0.12 : 0.12;
    if (sledge.bump !== tree) {
      Object.assign(sledge, { bump: tree, slow: 14 });
      events.push({ type: 'bumped', slot, x, z });
    }
  }
  player.x = clamp(player.x + sideways, RUN.x0 + 0.5, RUN.x1 - 0.5);
  player.z -= forward / STEPS_PER_SECOND;
  player.facing = Math.PI - sledge.leanX * 0.5;
  STARS[sledge.course]!.forEach((star, i) => {
    if (sledge.stars.includes(i) || !near(star, player, 1.1)) return;
    sledge.stars.push(i);
    events.push({ type: 'gotStar', slot, ...star });
  });
  Object.assign(sledge, { leanX: 0, leanZ: 0 });
  if (player.z > RUN.end) return events;
  const stars = sledge.stars.length;
  const coins = RIDE_COINS + stars * STAR_COINS;
  packOf(world, player).coins += coins;
  Object.assign(player, { sledge: null, x: SLEDGE_STAND.x + (slot === 0 ? -0.8 : 0.8), z: SLEDGE_STAND.z + 1.5, facing: 0, hopTicks: 0 });
  return [...events, { type: 'slid', slot, stars, coins }];
}

// --- Ice, bath and snowballs -----------------------------------------------

const ICE = { speed: 0.3, grip: 0.12 };

/** Pushes off on the ice. */
export function skate(player: Player, x: number, z: number): void {
  const length = Math.max(1, Math.hypot(x, z));
  player.glide.x += (x / length) * ICE.speed * ICE.grip;
  player.glide.z += (z / length) * ICE.speed * ICE.grip;
}

/** One step of gliding on. Only the ice does that. */
export function glide(world: World, player: Player): void {
  if (!onIce(player.x, player.z) || player.line || player.seat || player.sledge) {
    if (!player.moving || player.line) player.glide = { x: 0, z: 0 };
    return;
  }
  const { x, z } = player;
  const to = move(world, x, z, player.glide.x, player.glide.z, PLAYER_RADIUS);
  Object.assign(player, to);
  // Whatever stops it takes the speed away.
  player.glide = { x: (to.x - x) * (1 - ICE.grip), z: (to.z - z) * (1 - ICE.grip) };
  if (Math.hypot(player.glide.x, player.glide.z) < 0.005) player.glide = { x: 0, z: 0 };
}

/** A warm bath together is as good as petting. */
export function bathe(world: World, player: Player): SnowEvent[] {
  if (!inSpring(player.x, player.z)) return [];
  const friends = world.animals.filter((a) => a.follow === player.slot && !a.petted && near(a, SPRING, SPRING.r + 0.6));
  for (const animal of friends) animal.petted = true;
  return friends.map(({ id }) => ({ type: 'bathed', slot: player.slot, animal: id }));
}

/** Rolls the balls that a player walks into. They never hold anybody. */
export function pushSnowballs(world: World, player: Player): SnowEvent[] {
  if (!player.moving || regionOf(player.x) !== 'snow') return [];
  return world.snowballs.flatMap((ball, i): SnowEvent[] => {
    const [dx, dz] = [ball.x - player.x, ball.z - player.z];
    const distance = Math.hypot(dx, dz);
    const gap = ball.r + 0.35 - distance;
    if (gap <= 0 || distance < 0.05) return [];
    const to = move(world, ball.x, ball.z, (dx / distance) * gap, (dz / distance) * gap, 0.3);
    // There is always room for a child behind it.
    const room = ball.r + 0.9;
    to.x = clamp(to.x, Math.min(ball.x, VALLEY.x0 + room), Math.max(ball.x, VALLEY.x1 - room));
    to.z = clamp(to.z, Math.min(ball.z, VALLEY.z0 + room), Math.max(ball.z, VALLEY.z1 - room));
    if (solidAt(world, to.x, to.z, 0.2)) return [];
    ball.r = Math.min(BALL.max, ball.r + Math.hypot(to.x - ball.x, to.z - ball.z) * BALL.growth);
    Object.assign(ball, to);
    const spot = SNOWMAN_SPOTS.findIndex((s) => near(s, ball, 1.25));
    return spot < 0 ? [] : stack(world, player, i, spot);
  });
}

function stack(world: World, player: Player, index: number, spot: number): SnowEvent[] {
  const { slot } = player;
  const { r } = world.snowballs[index]!;
  world.snowballs[index] = { ...BALL_STARTS[index]!, r: BALL.start };
  const snowman = world.snowmen[spot]!;
  // A finished snowman stays until there are three new balls beside it.
  if (snowman.balls.length < 3) snowman.balls.push(r);
  else if ((snowman.next?.length ?? 0) < 2) {
    snowman.next = [...(snowman.next ?? []), r];
    return [{ type: 'snowballStuck', slot, spot, ...SNOWMAN_SPOTS[spot]! }];
  } else {
    snowman.balls = [...snowman.next!, r];
    delete snowman.next;
  }
  const at = SNOWMAN_SPOTS[spot]!;
  if (snowman.balls.length < 3) return [{ type: 'snowballStuck', slot, spot, ...at }];
  // Bare heads lend it a woolly hat.
  snowman.hat = world.avatars.find((a) => a.id === player.avatarId)?.hat ?? 2;
  const events: SnowEvent[] = [{ type: 'snowmanMade', slot, spot, ...at }];
  if (world.snowmanDay === world.day) return events;
  world.snowmanDay = world.day;
  return [...events, { type: 'found', slot, ...addFind(world, packOf(world, player), randomCrystal(world), false), ...at }];
}
