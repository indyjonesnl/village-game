import { PLACES, type Point, SHOP, tileCenter } from '../data/layout';
import { basketCount } from './economy';
import { canWater, isRipe } from './farming';
import { playerAt } from './players';
import type { Player, Slot, World } from './types';

export type TileAction = 'plant' | 'water' | 'harvest' | 'placeSprinkler' | 'pickSprinkler';
export type Target =
  | { kind: 'tile'; index: number; action: TileAction }
  | { kind: 'crate' | 'shop' | 'ideaTree' | 'bed' | 'wardrobe' }
  | { kind: 'villager'; id: string }
  | null;

const REACH = 1.8;
const HALF_ANGLE = (75 * Math.PI) / 180;
/** Things this close count as in front, whichever way the player looks. */
const UNDERFOOT = 0.6;
/** Half the length of the shop counter. */
const COUNTER = 2.4;
const TRUNK = 0.8;

function tileAction(world: World, player: Player, index: number): TileAction | null {
  const tile = world.tiles[index]!;
  if (tile.sprinkler) return 'pickSprinkler';
  if (!tile.crop) return player.held === 'sprinkler' ? 'placeSprinkler' : 'plant';
  if (isRipe(tile.crop)) return 'harvest';
  return canWater(world, index) ? 'water' : null;
}

/** Lower is better; null is out of reach. Straight ahead beats slightly nearer to the side. */
function score(player: Player, point: Point, size: number): number | null {
  const dx = point.x - player.x;
  const dz = point.z - player.z;
  const distance = Math.max(0, Math.hypot(dx, dz) - size);
  if (distance > REACH) return null;
  if (Math.hypot(dx, dz) < UNDERFOOT) return distance;
  const turn = Math.atan2(dx, dz) - player.facing;
  const angle = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  return angle > HALF_ANGLE ? null : distance + angle * 0.5;
}

/** What Do would act on. Things without a useful action are skipped. */
export function findTarget(world: World, slot: Slot): Target {
  const player = playerAt(world, slot);
  if (!player) return null;
  let best: Target = null;
  let bestScore = Infinity;
  const consider = (target: Target, point: Point, penalty = 0, size = 0) => {
    const value = score(player, point, size);
    if (value === null || value + penalty >= bestScore) return;
    best = target;
    bestScore = value + penalty;
  };
  world.tiles.forEach((tile, index) => {
    const action = tileAction(world, player, index);
    // Picking up a sprinkler comes last, so busy button pressing does not undo it.
    if (action) consider({ kind: 'tile', index, action }, tileCenter(tile), action === 'pickSprinkler' ? REACH * 2 : 0);
  });
  if (basketCount(world) > 0) consider({ kind: 'crate' }, PLACES.crate);
  consider({ kind: 'shop' }, { x: Math.max(SHOP.x - COUNTER, Math.min(player.x, SHOP.x + COUNTER)), z: PLACES.shop.z });
  // Measured from the bark, not from the middle of the thick trunk.
  consider({ kind: 'ideaTree' }, PLACES.ideaTree, 0, TRUNK);
  for (const kind of ['bed', 'wardrobe'] as const) consider({ kind }, PLACES[kind]);
  for (const villager of world.villagers) consider({ kind: 'villager', id: villager.id }, villager, 0.5);
  return best;
}
