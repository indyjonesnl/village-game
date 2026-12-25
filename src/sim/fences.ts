import { MAX_FENCES } from '../data/animals';
import { covers, flowerAt, isGrass } from './ground';
import { ownerOf, ownerPack, packOf } from './packs';
import type { Player, World } from './types';

export const fenceAt = (world: World, gx: number, gz: number): boolean => world.fences.some((f) => f.gx === gx && f.gz === gz);

/** Whether a new piece fits here: free grass, and no animal in the way. */
export const canFence = (world: World, gx: number, gz: number): boolean =>
  world.fences.length < MAX_FENCES &&
  Number.isInteger(gx) &&
  Number.isInteger(gz) &&
  isGrass(gx, gz) &&
  !fenceAt(world, gx, gz) &&
  !flowerAt(world, gx, gz) &&
  !world.decorations.some((deco) => covers(deco, gx, gz, 0.4)) &&
  world.animals.every((a) => a.follow !== null || Math.max(Math.abs(a.x - gx), Math.abs(a.z - gz)) > 0.8);

/** The square in front of a player. */
export const cellAhead = (player: Player): { gx: number; gz: number } => ({
  gx: Math.round(player.x + Math.sin(player.facing) * 1.1) + 0,
  gz: Math.round(player.z + Math.cos(player.facing) * 1.1) + 0,
});

export function placeFence(world: World, player: Player, gx: number, gz: number): boolean {
  const pack = packOf(world, player);
  if (pack.fencePieces < 1 || !canFence(world, gx, gz)) return false;
  pack.fencePieces--;
  world.fences.push({ gx, gz, ...ownerOf(world, pack) });
  player.fenceCell = `${gx},${gz}`;
  return true;
}

export function pickFence(world: World, player: Player, gx: number, gz: number): void {
  const fence = world.fences.find((f) => f.gx === gx && f.gz === gz);
  if (!fence) return;
  world.fences = world.fences.filter((f) => f !== fence);
  ownerPack(world, fence, packOf(world, player)).fencePieces++;
  player.fenceCell = `${gx},${gz}`;
}
