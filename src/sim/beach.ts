import { BEACH_GATE, BEACH_OBSTACLES, JETTY, MAX_SHELLS, SAND, SHORE } from '../data/beach';
import { FISH, FISH_IDS, type FishInfo, GOLDEN_FIND, INSECTS, MUSEUM_PRESENTS, SHELL_IDS, SHELLS } from '../data/finds';
import { type Point, POND } from '../data/layout';
import { inBrook } from './forest';
import { solidAt } from './ground';
import { aroundIsland } from './island';
import { type Area, freeIn } from './movement';
import { regionOf } from './regions';
import { packOf } from './packs';
import { nextRandom } from './rng';
import { inHole } from './snow';
import { dayOrNight, STEPS_PER_SECOND } from './time';
import type { FindId, FishId, Line, Pack, Player, ShellId, Slot, World } from './types';

export { isBeach } from './regions';
export const beachOpen = (world: World): boolean => world.ideas.includes('beachPath');

/** The sand, and the jetty that reaches into the sea. */
export const BEACH: Area = {
  obstacles: BEACH_OBSTACLES,
  keepIn(x, z, radius) {
    const near = [SAND, JETTY].map(({ x0, x1, z0, z1 }) => ({ x: Math.max(x0 + radius, Math.min(x, x1 - radius)), z: Math.max(z0 + radius, Math.min(z, z1 - radius)) }));
    const away = (p: Point) => Math.hypot(p.x - x, p.z - z);
    return away(near[0]!) <= away(near[1]!) ? near[0]! : near[1]!;
  },
};

const onJetty = (x: number, z: number, margin: number) => x > JETTY.x0 - margin && x < JETTY.x1 + margin && z > JETTY.z0 - margin && z < JETTY.z1 + margin;

/** Whether things can stand here: dry sand, away from the gate and the jetty. */
export const isSand = (x: number, z: number): boolean =>
  z > SHORE + 1 && z < SAND.z1 && x > SAND.x0 && x < SAND.x1 && freeIn(BEACH, x, z, 0.45) && !onJetty(x, z, 0.8) && Math.hypot(x - BEACH_GATE.x, z - BEACH_GATE.z) > 2.6;

// --- Finds -----------------------------------------------------------------

export interface Found {
  id: FindId;
  golden: boolean;
  first: boolean;
}

/** The first of a kind is kept for the museum; the others can be sold. */
export function addFind(world: World, pack: Pack, id: FindId, golden: boolean): Found {
  const first = !world.found.includes(id);
  if (first) {
    world.found.push(id);
    world.deeds.finds = world.found.length;
    if (id in INSECTS) world.deeds.insects++;
    // The penguin beside the hole in the ice would not understand waiting for a second one.
    if (id in FISH && FISH[id as FishId].water === 'ice') pack.basket[id].normal++;
  } else pack.basket[id][golden ? 'golden' : 'normal']++;
  return { id, golden: golden && !first, first };
}

/** Rarer things have a higher price. New ones are a little more eager. */
export function pickFind<T extends FindId>(world: World, list: readonly T[], price: (id: T) => number): T {
  const weights = list.map((id) => (world.found.includes(id) ? 1 : 2) / Math.sqrt(price(id)));
  let roll = nextRandom(world) * weights.reduce((sum, weight) => sum + weight, 0);
  return list.find((_, i) => (roll -= weights[i]!) <= 0) ?? list[0]!;
}

export const randomShell = (world: World): ShellId => pickFind(world, SHELL_IDS, (id) => SHELLS[id].sellPrice);

/** The sea leaves new shells until there are enough again. */
export function washShells(world: World): void {
  if (!beachOpen(world)) return;
  for (let tries = 0; tries < 60 && world.shells.length < MAX_SHELLS; tries++) {
    const x = SAND.x0 + 1 + nextRandom(world) * (SAND.x1 - SAND.x0 - 2);
    const z = SHORE + 1.2 + nextRandom(world) * 6;
    if (!isSand(x, z) || solidAt(world, x, z, 0.6) || world.shells.some((s) => Math.hypot(s.x - x, s.z - z) < 1.5)) continue;
    const id = randomShell(world);
    world.shells.push({ id, golden: world.found.includes(id) && nextRandom(world) < GOLDEN_FIND.shell, x, z });
  }
}

/** Picks up the shells at the players' feet. */
export function collectShells(world: World): (Found & Point & { slot: Slot })[] {
  const found: (Found & Point & { slot: Slot })[] = [];
  world.shells = world.shells.filter(({ id, golden, x, z }) => {
    const player = world.players.find((p) => Math.hypot(p.x - x, p.z - z) < 0.9);
    if (player) found.push({ slot: player.slot, ...addFind(world, packOf(world, player), id, golden), x, z });
    return !player;
  });
  return found;
}

// --- Fishing ---------------------------------------------------------------

/** Presses this soon after the cast are only eagerness. */
const EAGER = 0.6 * STEPS_PER_SECOND;
const BITE = Math.round(1.4 * STEPS_PER_SECOND);
/** After this many misses the fish hooks itself. */
export const PATIENCE = 3;

function waterAt(x: number, z: number): FishInfo['water'] | null {
  const region = regionOf(x);
  if (region === 'beach') return z < SHORE - 1 && !onJetty(x, z, 0.25) ? 'sea' : null;
  if (region === 'snow') return inHole(x, z) ? 'ice' : null;
  if (region === 'island') return aroundIsland(x, z) ? 'sea' : null;
  // The brook has the same fish as the pond.
  if (region === 'forest') return inBrook(x, z) ? 'pond' : null;
  return Math.hypot(x - POND.x, z - POND.z) < POND.r - 0.35 ? 'pond' : null;
}

/** Where the float lands when this player casts, if there is water ahead. */
export function waterAhead(player: Player): Point | null {
  for (const reach of [2.6, 2.1, 3.2, 1.6]) {
    const at = { x: player.x + Math.sin(player.facing) * reach, z: player.z + Math.cos(player.facing) * reach };
    if (waterAt(at.x, at.z)) return at;
  }
  return null;
}

const nextWait = (world: World) => Math.round((3 + nextRandom(world) * 4) * STEPS_PER_SECOND);

export function castLine(world: World, player: Player, at: Point): void {
  const water = waterAt(at.x, at.z);
  const when = dayOrNight(world);
  const fish: FishId = pickFind(world, FISH_IDS.filter((id) => FISH[id].water === water && (FISH[id].when ?? when) === when), (id) => FISH[id].sellPrice);
  player.line = { x: at.x, z: at.z, fish, age: 0, wait: nextWait(world), bite: 0, misses: 0 };
}

type Tug = { type: 'fishBites' | 'fishAway'; slot: Slot; x: number; z: number } | ({ type: 'found'; slot: Slot } & Found & Point);

function land(world: World, player: Player, line: Line, chance: number): Tug {
  player.line = null;
  return { type: 'found', slot: player.slot, ...addFind(world, packOf(world, player), line.fish, nextRandom(world) < chance), x: line.x, z: line.z };
}

function miss(world: World, player: Player, line: Line): Tug {
  Object.assign(line, { misses: line.misses + 1, bite: 0, wait: nextWait(world) });
  return { type: 'fishAway', slot: player.slot, x: line.x, z: line.z };
}

/** Do with a line in the water. A press at the wrong moment only means waiting for another bite. */
export function pull(world: World, player: Player, line: Line, expert: boolean): Tug[] {
  if (line.bite > 0) return [land(world, player, line, GOLDEN_FIND.inTime + (expert ? GOLDEN_FIND.curator : 0))];
  if (line.age < EAGER || line.misses >= PATIENCE) return [];
  return [miss(world, player, line)];
}

/** One step of waiting for a bite. */
export function fish(world: World, player: Player): Tug[] {
  const { line } = player;
  if (!line) return [];
  line.age++;
  if (line.bite > 0) return --line.bite === 0 ? [miss(world, player, line)] : [];
  if (--line.wait > 0) return [];
  if (line.misses >= PATIENCE) return [land(world, player, line, GOLDEN_FIND.hooked)];
  line.bite = BITE;
  return [{ type: 'fishBites', slot: player.slot, x: line.x, z: line.z }];
}

// --- Museum ----------------------------------------------------------------

export const museumOpen = (world: World): boolean => world.villagers.some((v) => v.id === 'curator');

/** Gives the first of a kind to the museum. Returns the present that comes with it, if any. */
export function donate(world: World, pack: Pack, id: FindId): { count: number; present: (typeof MUSEUM_PRESENTS)[number] | undefined } | null {
  if (!museumOpen(world) || !world.found.includes(id) || world.given.includes(id)) return null;
  world.given.push(id);
  const count = world.given.length;
  const present = MUSEUM_PRESENTS.find((p) => p.count === count);
  if (present?.piece) pack.decoBox[present.piece]++;
  return { count, present };
}
