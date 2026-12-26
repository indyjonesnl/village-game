import { EMBLEMS, OWN_COLORS } from '../data/avatars';
import { DECORATIONS } from '../data/decorations';
import { FLOWER_IDS } from '../data/flowers';
import { PLACES, type Point } from '../data/layout';
import { beachOpen } from './beach';
import { SHOP_ORDER, stockOf } from './economy';
import { addFarm } from './farms';
import { fenceAt } from './fences';
import { forestOpen } from './forest';
import { covers } from './ground';
import { free, move } from './house';
import { mountainOpen } from './mountains';
import { packOf } from './packs';
import { PLAYER_RADIUS } from './movement';
import { lean, onIce, skate, snowOpen } from './snow';
import { STEPS_PER_SECOND } from './time';
import type { Avatar, Held, Pack, Player, Slot, World } from './types';

export const MAX_AVATARS = 4;
export const HOP_TICKS = 10;
const WALK_SPEED = 4;

export const playerAt = (world: World, slot: Slot): Player | undefined => world.players.find((p) => p.slot === slot);

/** The emblem or colour they want, or the next one that no other character has. */
export function freeMark(others: readonly Avatar[], part: 'emblem' | 'color', wanted: number): number {
  const count = part === 'emblem' ? EMBLEMS.length : OWN_COLORS.length;
  const taken = others.map((a) => a[part]);
  const options = Array.from({ length: count }, (_, i) => ((Number.isInteger(wanted) && wanted > 0 ? wanted : 0) + i) % count);
  return options.find((option) => !taken.includes(option)) ?? 0;
}

/** Adds or updates a character. Returns false when the village is full. */
export function saveAvatar(world: World, avatar: Avatar): boolean {
  const others = world.avatars.filter((a) => a.id !== avatar.id);
  const own = { ...avatar, emblem: freeMark(others, 'emblem', avatar.emblem), color: freeMark(others, 'color', avatar.color) };
  const index = world.avatars.findIndex((a) => a.id === avatar.id);
  if (index >= 0) world.avatars[index] = own;
  else if (world.avatars.length < MAX_AVATARS) world.avatars.push(own);
  else return false;
  packOf(world, { avatarId: avatar.id });
  addFarm(world, avatar.id);
  return true;
}

export function join(world: World, slot: Slot, avatar: Avatar): void {
  if (playerAt(world, slot) || world.players.some((p) => p.avatarId === avatar.id) || !saveAvatar(world, avatar)) return;
  const spawn = slot === 0 ? PLACES.spawn0 : PLACES.spawn1;
  world.players.push({ slot, avatarId: avatar.id, ...spawn, facing: 0, hopTicks: 0, held: 'carrot', inBed: false, bedAt: null, fenceCell: '', deco: null, decoColor: 0, seat: null, pushTicks: 0, tune: 0, line: null, sledge: null, glide: { x: 0, z: 0 }, moving: false, still: 0, busy: 0, woke: null });
}

const PUSH_TICKS = 8;

/** Solid pieces stop a player, but whoever keeps pushing hops over: nobody is ever locked in. */
function besideDecorations(world: World, player: Player, to: Point): Point {
  // What a player already stands in, for instance after a hop, does not hold them.
  const bumps = ({ x, z }: Point) =>
    world.decorations.some((d) => DECORATIONS[d.kind].solid && covers(d, x, z, 0.3) && !covers(d, player.x, player.z, 0.3));
  if (!bumps(to)) {
    player.pushTicks = 0;
    return to;
  }
  const slides = [{ x: to.x, z: player.z }, { x: player.x, z: to.z }];
  const slide = slides.find((s) => Math.hypot(s.x - player.x, s.z - player.z) > 0.06 && !bumps(s) && free(world, s.x, s.z, PLAYER_RADIUS));
  if (slide) return slide;
  if (++player.pushTicks < PUSH_TICKS) return { x: player.x, z: player.z };
  player.pushTicks = 0;
  player.hopTicks = HOP_TICKS;
  return to;
}

export function walk(world: World, player: Player, x: number, z: number): void {
  const length = Math.hypot(x, z);
  if (length === 0) return;
  if (player.sledge) return lean(player, x, z);
  const speed = WALK_SPEED / STEPS_PER_SECOND / Math.max(1, length);
  const to = move(world, player.x, player.z, x * speed, z * speed, PLAYER_RADIUS);
  player.seat = null;
  player.line = null;
  if (onIce(player.x, player.z)) skate(player, x, z);
  else {
    // Whoever walks onto the ice keeps this speed.
    player.glide = { x: to.x - player.x, z: to.z - player.z };
    Object.assign(player, player.hopTicks > 0 ? to : besideDecorations(world, player, to));
  }
  player.facing = Math.atan2(x, z);
  player.moving = true;
  player.inBed = false;
  // Fences are for animals: children hop over, so nobody is ever locked in.
  if (player.hopTicks === 0 && fenceAt(world, Math.round(player.x), Math.round(player.z))) player.hopTicks = HOP_TICKS;
}

const hasDecorations = (world: World, pack: Pack): boolean => world.decorations.length > 0 || Object.values(pack.decoBox).some((n) => n > 0);

/** What a player can hold: carrots always, the rest while in stock. */
export function heldChoices(world: World, pack: Pack): Held[] {
  const stocked: Held[] = SHOP_ORDER.filter((item) => stockOf(pack, item) > 0);
  // Without this, the last piece in the grass could never be picked up again.
  const flowers: Held[] = FLOWER_IDS.filter((id) => pack.flowerSeeds[id] > 0);
  return ['carrot', ...stocked, ...(pack.bigSprinklers > 0 ? (['bigSprinkler'] as const) : []), ...flowers, ...(world.flowers.length > 0 ? (['trowel'] as const) : []), ...(beachOpen(world) || snowOpen(world) ? (['rod'] as const) : []), ...(forestOpen(world) ? (['net'] as const) : []), ...(mountainOpen(world) ? (['pickaxe'] as const) : []), ...(pack.fencePieces + world.fences.length > 0 ? (['fence'] as const) : []), ...(hasDecorations(world, pack) ? (['decoBox'] as const) : [])];
}

export function cycleHeld(world: World, player: Player, dir: -1 | 1): void {
  const choices = heldChoices(world, packOf(world, player));
  const next = (choices.indexOf(player.held) + dir + choices.length) % choices.length;
  player.held = choices[next]!;
  player.deco = null;
  player.line = null;
}

/** Hands never hold something that ran out. */
export function dropMissingItems(world: World): void {
  for (const player of world.players) {
    const pack = packOf(world, player);
    const choices = heldChoices(world, pack);
    if (!choices.includes(player.held)) player.held = 'carrot';
    if (player.held !== 'rod') player.line = null;
    if (player.deco && pack.decoBox[player.deco] < 1) player.deco = null;
  }
}
