import { ANIMALS, LUCK, MAX_ANIMALS, MAX_GOODS } from '../data/animals';
import { CROP_IDS } from '../data/crops';
import { STAGE } from '../data/festivals';
import { isWild } from '../data/wild';
import { ISLAND_ENTRANCE, LAGOON_SIDE } from '../data/island';
import { SLEDGE_STAND, SNOW_ENTRANCE } from '../data/snow';
import { BEACH_ENTRANCE } from '../data/beach';
import { FISH, SHELLS } from '../data/finds';
import { FOREST_ENTRANCE } from '../data/forest';
import { FARM_ENTRANCE, plotX } from '../data/farms';
import { dwellingAt, dwellingX } from '../data/house';
import { type InteriorId, INTERIORS } from '../data/interiors';
import { CAVE_ENTRANCE, MOUNTAIN_ENTRANCE } from '../data/mountains';
import { type Point, TILE, tileCenter } from '../data/layout';
import { storeOpen } from './economy';
import { plotAt } from './farms';
import { solidAt } from './ground';
import { ENTRANCE, free, move } from './house';
import { playerAt } from './players';
import { ownerPack, packOf } from './packs';
import { regionOf } from './regions';
import { nextRandom } from './rng';
import { festivalOf } from './seasons';
import { isFlower, stash } from './goods';
import { inLagoon } from './island';
import { backToTheWild, newAnimal } from './wild';
import { HOUR, MORNING, STEPS_PER_SECOND } from './time';
import type { Animal, AnimalKind, Good, Pack, Player, ProductId, Slot, World } from './types';

const RADIUS = 0.3;
const SPEED: Record<AnimalKind, number> = { chicken: 0.9, bunny: 1.3, capybara: 0.6, penguin: 0.6, fox: 1.2, parrot: 1, turtle: 0.4 };
const FENCE_REACH = 0.5 + RADIUS - 0.05;
const FIELD_REACH = TILE / 2 + 0.15;
const SHY_DISTANCE = 1.6;
/** Farther than this and a follower simply appears beside its friend again. */
const LOST_DISTANCE = 9;
const CAPYBARA_REACH = 5;
const PICK_UP = 0.9;

export const animalById = (world: World, id: number): Animal | undefined => world.animals.find((a) => a.id === id);

/** Whether an animal can stand here by itself: not in a fence, on the field or in a building. */
export const animalFree = (world: World, x: number, z: number): boolean =>
  free(world, x, z, RADIUS) &&
  !inLagoon(x, z) &&
  !(festivalOf(world) && Math.hypot(x - STAGE.x, z - STAGE.z) < STAGE.r + RADIUS) &&
  !solidAt(world, x, z, RADIUS - 0.05) &&
  !world.fences.some((f) => Math.abs(f.gx - x) < FENCE_REACH && Math.abs(f.gz - z) < FENCE_REACH) &&
  !world.tiles.some((tile) => {
    const c = tileCenter(tile);
    return Math.abs(c.x - x) < FIELD_REACH && Math.abs(c.z - z) < FIELD_REACH;
  });

/** Nobody stays behind on the sledge run or under water: this is where they wait instead. */
function refuge(x: number): Point | null {
  const region = regionOf(x);
  return region === 'sledge' ? { x: SLEDGE_STAND.x, z: SLEDGE_STAND.z + 3 } : region === 'reef' ? LAGOON_SIDE : null;
}

/** The nearest free place around a point. */
function freeNear(world: World, x: number, z: number): Point {
  for (let r = 0; r < 14; r += 0.35)
    for (let i = 0; i < 16; i++) {
      const at = { x: x + Math.sin((i * Math.PI) / 8) * r, z: z + Math.cos((i * Math.PI) / 8) * r };
      if (animalFree(world, at.x, at.z)) return at;
    }
  const region = regionOf(x);
  if (region in INTERIORS) return INTERIORS[region as InteriorId].entrance;
  return { house: ENTRANCE, beach: BEACH_ENTRANCE, forest: FOREST_ENTRANCE, mountains: MOUNTAIN_ENTRANCE, cave: CAVE_ENTRANCE, snow: SNOW_ENTRANCE, sledge: SNOW_ENTRANCE, island: ISLAND_ENTRANCE, reef: ISLAND_ENTRANCE, farms: { x: plotX(plotAt(x) ?? 0) + FARM_ENTRANCE.x, z: FARM_ENTRANCE.z }, farmhouse: { x: dwellingX(dwellingAt(x)) + ENTRANCE.x, z: ENTRANCE.z }, village: { x: 0, z: 20 } }[region as Exclude<typeof region, InteriorId>];
}

function settle(world: World, a: Animal, near: Point): void {
  a.follow = null;
  const safe = refuge(a.x);
  if (safe) Object.assign(a, (near = safe));
  if (!animalFree(world, a.x, a.z)) Object.assign(a, freeNear(world, near.x, near.z));
  Object.assign(a, { goalX: a.x, goalZ: a.z, waitTicks: 2 * STEPS_PER_SECOND });
}

/** Tells a follower to stay here. */
export const stay = (world: World, a: Animal, player: Player): void => settle(world, a, player);

export function buyAnimal(world: World, player: Player, kind: AnimalKind): Animal | null {
  const { price } = ANIMALS[kind];
  const pack = packOf(world, player);
  if (!storeOpen(world) || price === 0 || world.animals.length >= MAX_ANIMALS || pack.coins < price) return null;
  pack.coins -= price;
  return newAnimal(world, player, kind, move(world, player.x, player.z, 0.9, 0.3, RADIUS));
}

export function returnAnimal(world: World, pack: Pack, a: Animal): void {
  world.animals = world.animals.filter((other) => other !== a);
  ownerPack(world, a, pack).coins += ANIMALS[a.kind].price;
  if (isWild(a.kind)) backToTheWild(world, a.kind, a);
}

/** Any crop, and whatever else it loves. */
export const eats = (kind: AnimalKind, food: ProductId): boolean => (CROP_IDS as ProductId[]).includes(food) || ANIMALS[kind].favourites.includes(food);

/** Gives one ordinary crop from the basket. Golden ones are for the children. */
export function canFeed(pack: Pack, a: Animal, food: ProductId): boolean {
  // A friend may have fed it already, but there is always room for its favourite.
  return eats(a.kind, food) && pack.basket[food].normal > 0 && (a.fed === 0 || (a.fed === 1 && ANIMALS[a.kind].favourites.includes(food)));
}

export function feed(pack: Pack, a: Animal, food: ProductId): boolean {
  if (!canFeed(pack, a, food)) return false;
  pack.basket[food].normal--;
  a.fed = ANIMALS[a.kind].favourites.includes(food) ? 2 : 1;
  return true;
}

function walkAlong(world: World, a: Animal, player: Player): void {
  const place = world.animals.filter((other) => other.follow === a.follow).indexOf(a);
  if (player.sledge) {
    Object.assign(a, { x: player.x, z: player.z + 1.1 + place * 0.7, facing: Math.PI });
    return;
  }
  const dx = player.x - a.x;
  const dz = player.z - a.z;
  const distance = Math.hypot(dx, dz);
  if (distance > LOST_DISTANCE) {
    Object.assign(a, move(world, player.x, player.z, 0, 0, RADIUS));
    return;
  }
  if (distance > 0.1) a.facing = Math.atan2(dx, dz);
  const gap = 1.2 + place * 0.6;
  if (distance <= gap) return;
  const speed = Math.min(distance - gap, (distance > gap + 1.5 ? 5.5 : 3.8) / STEPS_PER_SECOND);
  Object.assign(a, move(world, a.x, a.z, (dx / distance) * speed, (dz / distance) * speed, RADIUS));
}

function chooseGoal(world: World, a: Animal): void {
  const close = (p: Point) => Math.hypot(p.x - a.x, p.z - a.z) < 10;
  const friend = a.kind === 'capybara' ? undefined : world.animals.find((o) => o.kind === 'capybara' && close(o));
  // A hutch at night, a drink by day, and otherwise the calmest friend around.
  const night = world.clock < MORNING || world.clock > 20 * HOUR;
  const piece = world.decorations.map((d) => ({ kind: d.kind, x: d.gx, z: d.gz })).find((d) => d.kind === (night ? 'hutch' : 'trough') && close(d));
  const together = nextRandom(world) < 0.5 && (piece && (!friend || nextRandom(world) < 0.5) ? piece : friend);
  const angle = nextRandom(world) * Math.PI * 2;
  const reach = together ? 1.1 : 1 + nextRandom(world) * 3;
  const from = together || a;
  a.goalX = from.x + Math.sin(angle) * reach;
  a.goalZ = from.z + Math.cos(angle) * reach;
  a.waitTicks = Math.round((2 + nextRandom(world) * 5) * STEPS_PER_SECOND);
}

function stroll(world: World, a: Animal): void {
  const visitor = world.players.find((p) => Math.hypot(p.x - a.x, p.z - a.z) < SHY_DISTANCE);
  if (visitor) {
    a.facing = Math.atan2(visitor.x - a.x, visitor.z - a.z);
    return;
  }
  if (a.waitTicks > 0) {
    a.waitTicks--;
    return;
  }
  const dx = a.goalX - a.x;
  const dz = a.goalZ - a.z;
  const distance = Math.hypot(dx, dz);
  const speed = SPEED[a.kind] / STEPS_PER_SECOND;
  if (distance <= speed) return chooseGoal(world, a);
  const next = { x: a.x + (dx / distance) * speed, z: a.z + (dz / distance) * speed };
  if (animalFree(world, next.x, next.z)) {
    Object.assign(a, next);
    a.facing = Math.atan2(dx, dz);
    return;
  }
  // The field may have grown under its feet.
  if (!animalFree(world, a.x, a.z)) settle(world, a, a);
  else chooseGoal(world, a);
}

export function moveAnimals(world: World): void {
  for (const a of world.animals) {
    const friend = a.follow === null ? undefined : playerAt(world, a.follow);
    if (friend) walkAlong(world, a, friend);
    else if (a.follow !== null || refuge(a.x)) settle(world, a, a);
    else stroll(world, a);
  }
}

/** How likely this animal's next good is golden. */
function luck(world: World, a: Animal): number {
  const calm = world.animals.filter((o) => o.kind === 'capybara' && Math.hypot(o.x - a.x, o.z - a.z) <= CAPYBARA_REACH);
  const company = calm.length === 0 ? 0 : LUCK.capybara + (calm.some((o) => o.fed) ? LUCK.fedCapybara : 0);
  return LUCK.always + (a.petted ? LUCK.petted : 0) + [0, LUCK.fed, LUCK.favourite][a.fed]! + company;
}

/** What it brings today: of fish and shells only kinds that the children know. */
function bring(world: World, ids: Good['id'][]): Good['id'] {
  if (ids.length === 1) return ids[0]!;
  const known = ids.filter((id) => !(id in FISH || id in SHELLS) || (world.found as Good['id'][]).includes(id));
  return known[Math.floor(nextRandom(world) * known.length)] ?? ids[0]!;
}

/** Every morning: eggs, wool, and a fresh day of care. */
export function animalMorning(world: World): void {
  for (const a of world.animals) {
    const { good } = ANIMALS[a.kind];
    if (!good) continue;
    a.days++;
    const chance = luck(world, a);
    // Whatever finds no place on the grass waits inside the animal.
    for (let i = 0; a.days >= good.mornings && world.goods.length < MAX_GOODS && !refuge(a.x); i++) {
      const angle = a.facing + Math.PI + i * 1.3;
      const spot = { x: a.x + Math.sin(angle) * 0.5, z: a.z + Math.cos(angle) * 0.5 };
      const { x, z } = animalFree(world, spot.x, spot.z) ? spot : a;
      const id = bring(world, good.ids);
      world.goods.push({ id, golden: nextRandom(world) < chance && id !== 'wood' && !isFlower(id), x, z, ...(a.by === undefined ? {} : { by: a.by }) });
      a.days -= good.mornings;
    }
  }
  for (const a of world.animals) Object.assign(a, { petted: false, fed: 0 });
}

/** Picks up everything at the players' feet. */
export function collectGoods(world: World): (Good & { slot: Slot })[] {
  if (world.goods.length === 0) return [];
  const found: (Good & { slot: Slot })[] = [];
  world.goods = world.goods.filter((good) => {
    const player = world.players.find((p) => !p.inBed && Math.hypot(p.x - good.x, p.z - good.z) < PICK_UP);
    if (!player) return true;
    stash(packOf(world, player), good);
    const { by: _, ...what } = good;
    found.push({ ...what, slot: player.slot });
    return false;
  });
  return found;
}
