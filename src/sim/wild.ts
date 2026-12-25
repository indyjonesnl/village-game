import { ANIMAL_COLORS, ANIMAL_NAMES, MAX_ANIMALS } from '../data/animals';
import type { Point } from '../data/layout';
import { TRUST, WILD, WILD_KINDS, type WildKind } from '../data/wild';
import { animalFree } from './animals';
import { ownerOf, packOf } from './packs';
import { nextRandom } from './rng';
import { STEPS_PER_SECOND } from './time';
import type { Animal, Player, Slot, Wild, World } from './types';

const near = (a: Point, b: Point, distance: number) => Math.hypot(a.x - b.x, a.z - b.z) < distance;

function newWild(kind: WildKind): Wild {
  const { x, z } = WILD[kind].home;
  return { kind, x, z, facing: 0, goalX: x, goalZ: z, waitTicks: 0, trust: 0, fed: false };
}

/** Everybody is hungry again, and wherever children can go there is one of each kind. */
export function wildMorning(world: World): void {
  for (const wild of world.wild) wild.fed = false;
  for (const kind of WILD_KINDS) if (world.ideas.includes(WILD[kind].idea) && !world.wild.some((a) => a.kind === kind)) world.wild.push(newWild(kind));
}

const PACE: Record<WildKind, number> = { penguin: 0.6, fox: 1.1, parrot: 0.9, turtle: 0.4 };

export function moveWild(world: World): void {
  for (const a of world.wild) {
    const visitor = world.players.find((p) => near(p, a, 2));
    if (visitor) {
      a.facing = Math.atan2(visitor.x - a.x, visitor.z - a.z);
      continue;
    }
    if (a.waitTicks > 0) {
      a.waitTicks--;
      continue;
    }
    const [dx, dz] = [a.goalX - a.x, a.goalZ - a.z];
    const distance = Math.hypot(dx, dz);
    const pace = PACE[a.kind] / STEPS_PER_SECOND;
    const next = { x: a.x + (dx / distance) * pace, z: a.z + (dz / distance) * pace };
    if (distance > pace && animalFree(world, next.x, next.z)) {
      Object.assign(a, next, { facing: Math.atan2(dx, dz) });
      continue;
    }
    // Something may have been built on top of it.
    const { home } = WILD[a.kind];
    if (!animalFree(world, a.x, a.z)) Object.assign(a, home);
    const angle = nextRandom(world) * Math.PI * 2;
    const reach = nextRandom(world) * 4;
    Object.assign(a, { goalX: home.x + Math.sin(angle) * reach, goalZ: home.z + Math.cos(angle) * reach, waitTicks: Math.round((2 + nextRandom(world) * 5) * STEPS_PER_SECOND) });
  }
}

type Meeting =
  | { type: 'wildWish' | 'wildPetted'; slot: Slot; kind: WildKind; x: number; z: number }
  | { type: 'wildFed'; slot: Slot; kind: WildKind; trust: number; x: number; z: number }
  | { type: 'animalJoined'; slot: Slot; animal: number; kind: WildKind }
  | { type: 'villageFull'; slot: Slot };

/** Do beside a wild animal: food on three different days, and it wants to come along. */
export function meetWild(world: World, player: Player, wild: Wild): Meeting {
  const { slot } = player;
  const { kind, x, z } = wild;
  const room = world.animals.length < MAX_ANIMALS;
  if (wild.known?.length) return room ? comeBack(world, player, wild) : { type: 'villageFull', slot };
  if (wild.trust >= TRUST) return room ? join(world, player, wild) : { type: 'villageFull', slot };
  if (wild.fed) return { type: 'wildPetted', slot, kind, x, z };
  const { basket } = packOf(world, player);
  const food = WILD[kind].food.find((id) => basket[id].normal > 0);
  if (!food) return { type: 'wildWish', slot, kind, x, z };
  basket[food].normal--;
  wild.fed = true;
  wild.trust++;
  return wild.trust >= TRUST && room ? join(world, player, wild) : { type: 'wildFed', slot, kind, trust: wild.trust, x, z };
}

function join(world: World, player: Player, wild: Wild): Meeting {
  const { kind, x, z, facing } = wild;
  const animal = newAnimal(world, player, kind, { x, z });
  animal.facing = facing;
  world.wild = world.wild.filter((a) => a !== wild);
  return { type: 'animalJoined', slot: player.slot, animal: animal.id, kind };
}

/** An old friend returns, just as it was; the wild one stays where it is. */
function comeBack(world: World, player: Player, wild: Wild): Meeting {
  const animal = newAnimal(world, player, wild.kind, wild);
  const [old, ...others] = wild.known!;
  Object.assign(animal, old, { facing: wild.facing });
  if (others.length > 0) wild.known = others;
  else delete wild.known;
  return { type: 'animalJoined', slot: player.slot, animal: animal.id, kind: wild.kind };
}

/** Somebody new for the village, who follows this player. */
export function newAnimal(world: World, player: Player, kind: Animal['kind'], { x, z }: Point): Animal {
  const names = ANIMAL_NAMES.filter((name) => !world.animals.some((a) => a.name === name));
  const animal: Animal = {
    id: Math.max(0, ...world.animals.map((a) => a.id)) + 1,
    kind,
    name: names[Math.floor(nextRandom(world) * names.length)]!,
    color: Math.floor(nextRandom(world) * ANIMAL_COLORS),
    x, z, facing: 0, goalX: x, goalZ: z, waitTicks: 0,
    follow: player.slot, petted: false, fed: 0, days: 0,
  };
  Object.assign(animal, ownerOf(world, packOf(world, player)));
  world.animals.push(animal);
  return animal;
}

/** Back where it came from, it still knows the children. */
export function backToTheWild(world: World, kind: WildKind, { name, color }: Animal): void {
  let wild = world.wild.find((a) => a.kind === kind);
  if (!wild) world.wild.push((wild = newWild(kind)));
  wild.known = [...(wild.known ?? []), { name, color }];
}
