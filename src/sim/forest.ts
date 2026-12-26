import { FARMS } from '../data/farms';
import { BRIDGE, BROOK, FORAGE_IDS, FOREST_GATE, FOREST_OBSTACLES, KNOCKS, LOG_TREES, MAX_FORAGE, MAX_INSECTS, WOODS } from '../data/forest';
import { GOLDEN_FIND, INSECT_IDS, INSECTS } from '../data/finds';
import { BOUND, type Point } from '../data/layout';
import { addFind, type Found, PATIENCE, pickFind } from './beach';
import { isGrass, solidAt } from './ground';
import { type Area, freeIn } from './movement';
import { regionOf } from './regions';
import { packOf } from './packs';
import { nextRandom } from './rng';
import { dayOrNight, STEPS_PER_SECOND } from './time';
import type { Forage, Insect, InsectId, Pack, Player, Slot, World } from './types';

export const forestOpen = (world: World): boolean => world.ideas.includes('forestPath');

export const FOREST: Area = {
  obstacles: FOREST_OBSTACLES,
  keepIn: (x, z, radius) => ({ x: Math.max(WOODS.x0 + radius, Math.min(x, WOODS.x1 - radius)), z: Math.max(WOODS.z0 + radius, Math.min(z, WOODS.z1 - radius)) }),
};

/** Whether things can stand here: open ground, away from the gate, the bridge and the trees with logs. */
export const isClearing = (x: number, z: number): boolean =>
  freeIn(FOREST, x, z, 0.45) &&
  Math.hypot(x - FOREST_GATE.x, z - FOREST_GATE.z) > 2.6 &&
  !(Math.abs(x - BROOK.x) < BROOK.half + 1.6 && Math.abs(z - BRIDGE.z) < BRIDGE.half + 0.6) &&
  LOG_TREES.every((tree) => Math.hypot(x - tree.x, z - tree.z) > 1.5);

export const inBrook = (x: number, z: number): boolean =>
  Math.abs(x - BROOK.x) < BROOK.half - 0.2 && z > WOODS.z0 && z < WOODS.z1 && Math.abs(z - BRIDGE.z) > BRIDGE.half + 0.2;

const somewhere = (world: World): Point => ({ x: WOODS.x0 + 1 + nextRandom(world) * (WOODS.x1 - WOODS.x0 - 2), z: WOODS.z0 + 1 + nextRandom(world) * (WOODS.z1 - WOODS.z0 - 2) });
const away = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

// --- Every morning ---------------------------------------------------------

/** New mushrooms and berries until there are enough again, and a log in every tree. */
export function forestMorning(world: World): void {
  if (!forestOpen(world)) return;
  world.logs = LOG_TREES.map(() => KNOCKS);
  for (let tries = 0; tries < 200 && world.forage.length < MAX_FORAGE; tries++) {
    const at = somewhere(world);
    if (!isClearing(at.x, at.z) || solidAt(world, at.x, at.z, 0.6) || world.forage.some((f) => away(f, at) < 1.8)) continue;
    // Turn by turn, so there is always some of each.
    const [one, two] = FORAGE_IDS.map((id) => world.forage.filter((f) => f.id === id).length);
    world.forage.push({ id: FORAGE_IDS[one! <= two! ? 0 : 1]!, ...at });
  }
}

/** Picks what grows at the players' feet. */
export function collectForage(world: World): (Forage & { slot: Slot })[] {
  const picked: (Forage & { slot: Slot })[] = [];
  world.forage = world.forage.filter((forage) => {
    const player = world.players.find((p) => away(p, forage) < 0.9);
    if (player) {
      packOf(world, player).basket[forage.id].normal++;
      picked.push({ slot: player.slot, ...forage });
    }
    return !player;
  });
  return picked;
}

/** Knocks on a tree. Returns whether its log came down. */
export function knock(world: World, pack: Pack, tree: number): boolean {
  if (!world.logs[tree] || --world.logs[tree]! > 0) return false;
  pack.basket.wood.normal++;
  world.deeds.materials++;
  return true;
}

// --- Insects ---------------------------------------------------------------

const FLIGHT = 2.6 / STEPS_PER_SECOND;
/** Running children this near may scare an insect away, with this chance for each step. */
const STARTLE = { distance: 1.7, chance: 0.03 };
/** Standing still for so long counts as quiet. */
const QUIET = 0.4 * STEPS_PER_SECOND;
const VISIT = 10 * STEPS_PER_SECOND;
/** Nearer than this, children would see insects appear or vanish. */
const SIGHT = 12;
const PERSONAL_SPACE = 4;

const flying = (insect: Insect): boolean => insect.x !== insect.toX || insect.z !== insect.toZ;
const restFor = (world: World): number => Math.round((3 + nextRandom(world) * 4) * STEPS_PER_SECOND);

/** Whether an insect can sit here. */
const perch = (kind: InsectId, at: Point): boolean => (INSECTS[kind].home === 'forest' ? isClearing(at.x, at.z) : ['village', 'farms'].includes(regionOf(at.x)) && freeSpot(at));
const freeSpot = ({ x, z }: Point): boolean => isGrass(Math.round(x), Math.round(z));

/** Off to another place nearby. */
function flutter(world: World, insect: Insect): void {
  insect.rest = 0;
  for (let tries = 0; tries < 12; tries++) {
    const angle = nextRandom(world) * Math.PI * 2;
    const reach = 1.4 + nextRandom(world) * 1.8;
    const to = { x: insect.x + Math.sin(angle) * reach, z: insect.z + Math.cos(angle) * reach };
    if (!perch(insect.kind, to)) continue;
    Object.assign(insect, { toX: to.x, toZ: to.z });
    return;
  }
  Object.assign(insect, { toX: insect.x, toZ: insect.z, rest: restFor(world) });
}

/** An insect got away. In the end it is too tired to fly. */
function escape(world: World, insect: Insect): void {
  if (++insect.misses < PATIENCE) flutter(world, insect);
  else Object.assign(insect, { toX: insect.x, toZ: insect.z, rest: 0 });
}

const welcomeNow = (world: World, kind: InsectId): boolean => {
  const { when, flower } = INSECTS[kind];
  return (!when || when === dayOrNight(world)) && (!flower || world.flowers.some((f) => f.kind === flower));
};

/** A place for a new insect: beside its flower, or anywhere open. */
function landing(world: World, kind: InsectId): Point {
  const { home, flower } = INSECTS[kind];
  if (home === 'forest') return somewhere(world);
  const flowers = world.flowers.filter((f) => f.kind === flower);
  if (flowers.length === 0) return { x: (nextRandom(world) * 2 - 1) * (BOUND - 1), z: (nextRandom(world) * 2 - 1) * (BOUND - 1) };
  const { gx, gz } = flowers[Math.floor(nextRandom(world) * flowers.length)]!;
  return { x: gx + nextRandom(world) * 0.4 - 0.2, z: gz + 0.25 };
}

/** Somewhere around a flower, in the village or on the farms. */
function approach(world: World, { x, z }: Point): Point {
  const angle = nextRandom(world) * Math.PI * 2;
  const within = (value: number, from: number, to: number) => Math.max(from + 1, Math.min(value, to - 1));
  const land = regionOf(x) === 'farms' ? FARMS : { x0: -BOUND, x1: BOUND, z0: -BOUND, z1: BOUND };
  return { x: within(x + Math.sin(angle) * 7, land.x0, land.x1), z: within(z + Math.cos(angle) * 7, land.z0, land.z1) };
}

/** Lets one insect of a kind that is not here yet settle in this region. */
function arrive(world: World, home: 'forest' | 'village'): void {
  const kinds = INSECT_IDS.filter((id) => INSECTS[id].home === home && welcomeNow(world, id) && !world.insects.some((i) => i.kind === id));
  if (kinds.length === 0) return;
  const kind = pickFind(world, kinds, (id) => INSECTS[id].sellPrice);
  for (let tries = 0; tries < 20; tries++) {
    const at = landing(world, kind);
    // Flower insects fly in from a distance, so a child may wait beside the flower.
    const from = INSECTS[kind].flower ? approach(world, at) : at;
    if (!perch(kind, at) || world.players.some((p) => away(p, from) < PERSONAL_SPACE)) continue;
    world.insects.push({ id: Math.max(0, ...world.insects.map((i) => i.id)) + 1, kind, ...from, toX: at.x, toZ: at.z, rest: restFor(world), misses: 0 });
    return;
  }
}

/** Fills both places with as many insects as they hold. */
export function fillInsects(world: World): void {
  if (!forestOpen(world)) return;
  for (const home of ['forest', 'village'] as const)
    for (let i = world.insects.filter((n) => INSECTS[n.kind].home === home).length; i < MAX_INSECTS[home]; i++) arrive(world, home);
}

export function moveInsects(world: World): void {
  if (!forestOpen(world)) return;
  if (world.tick % VISIT === 0) {
    world.insects = world.insects.filter((insect) => welcomeNow(world, insect.kind) || world.players.some((p) => away(p, insect) < SIGHT));
    for (const home of ['forest', 'village'] as const) if (world.insects.filter((n) => INSECTS[n.kind].home === home).length < MAX_INSECTS[home]) arrive(world, home);
  }
  for (const insect of world.insects) {
    if (insect.misses >= PATIENCE) continue;
    if (flying(insect)) {
      const distance = Math.hypot(insect.toX - insect.x, insect.toZ - insect.z);
      if (distance <= FLIGHT) Object.assign(insect, { x: insect.toX, z: insect.toZ, rest: restFor(world) });
      else Object.assign(insect, { x: insect.x + ((insect.toX - insect.x) / distance) * FLIGHT, z: insect.z + ((insect.toZ - insect.z) / distance) * FLIGHT });
    } else if (world.players.some((p) => p.moving && away(p, insect) < STARTLE.distance) && nextRandom(world) < STARTLE.chance) escape(world, insect);
    else if (--insect.rest <= 0) flutter(world, insect);
  }
}

type Swing = { type: 'netMissed'; slot: Slot; x: number; z: number } | ({ type: 'found'; slot: Slot } & Found & Point);

/** Do with the net. Whoever swings at an insect in flight only has to try again. */
export function swing(world: World, player: Player, insect: Insect, expert: boolean): Swing {
  const { x, z } = insect;
  if (flying(insect) && insect.misses < PATIENCE) {
    escape(world, insect);
    return { type: 'netMissed', slot: player.slot, x, z };
  }
  world.insects = world.insects.filter((i) => i !== insect);
  const chance = (player.still >= QUIET ? GOLDEN_FIND.quiet : GOLDEN_FIND.rushed) + (expert ? GOLDEN_FIND.curator : 0);
  return { type: 'found', slot: player.slot, ...addFind(world, packOf(world, player), insect.kind, nextRandom(world) < chance), x, z };
}
