import { PLACES } from '../data/layout';
import { SHOP_ORDER, stockOf } from './economy';
import { fenceAt } from './fences';
import { moveCircle, PLAYER_RADIUS } from './movement';
import { STEPS_PER_SECOND } from './time';
import type { Avatar, Held, Player, Slot, World } from './types';

export const MAX_AVATARS = 4;
export const HOP_TICKS = 10;
const WALK_SPEED = 4;

export const playerAt = (world: World, slot: Slot): Player | undefined => world.players.find((p) => p.slot === slot);

/** Adds or updates a character. Returns false when the village is full. */
export function saveAvatar(world: World, avatar: Avatar): boolean {
  const index = world.avatars.findIndex((a) => a.id === avatar.id);
  if (index >= 0) world.avatars[index] = { ...avatar };
  else if (world.avatars.length < MAX_AVATARS) world.avatars.push({ ...avatar });
  else return false;
  return true;
}

export function join(world: World, slot: Slot, avatar: Avatar): void {
  if (playerAt(world, slot) || world.players.some((p) => p.avatarId === avatar.id) || !saveAvatar(world, avatar)) return;
  const spawn = slot === 0 ? PLACES.spawn0 : PLACES.spawn1;
  world.players.push({ slot, avatarId: avatar.id, ...spawn, facing: 0, hopTicks: 0, held: 'carrot', inBed: false, fenceCell: '', moving: false });
}

export function walk(world: World, player: Player, x: number, z: number): void {
  const length = Math.hypot(x, z);
  if (length === 0) return;
  const speed = WALK_SPEED / STEPS_PER_SECOND / Math.max(1, length);
  Object.assign(player, moveCircle(player.x, player.z, x * speed, z * speed, PLAYER_RADIUS));
  player.facing = Math.atan2(x, z);
  player.moving = true;
  player.inBed = false;
  // Fences are for animals: children hop over, so nobody is ever locked in.
  if (player.hopTicks === 0 && fenceAt(world, Math.round(player.x), Math.round(player.z))) player.hopTicks = HOP_TICKS;
}

/** What a player can hold: carrots always, the rest while in stock. */
export function heldChoices(world: World): Held[] {
  const stocked = SHOP_ORDER.filter((item) => stockOf(world, item) > 0);
  // Without this, the last piece in the grass could never be picked up again.
  return ['carrot', ...stocked, ...(world.fencePieces + world.fences.length > 0 ? (['fence'] as const) : [])];
}

export function cycleHeld(world: World, player: Player, dir: -1 | 1): void {
  const choices = heldChoices(world);
  const next = (choices.indexOf(player.held) + dir + choices.length) % choices.length;
  player.held = choices[next]!;
}

/** Hands never hold something that ran out. */
export function dropMissingItems(world: World): void {
  const choices = heldChoices(world);
  for (const player of world.players) if (!choices.includes(player.held)) player.held = 'carrot';
}
