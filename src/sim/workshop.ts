import { GEM_IDS, TREASURES } from '../data/finds';
import { CRAFTS, HELPERS } from '../data/workshop';
import { inBasket } from './bakery';
import { isRipe, pickCrop } from './farming';
import type { CraftId, DecoKind, Player, World } from './types';

/** The workshop opens when the smith lives here. */
export const workshopOpen = (world: World): boolean => world.villagers.some((v) => v.id === 'smith');

export const gemsOf = (world: World): number => GEM_IDS.reduce((sum, id) => sum + inBasket(world, id), 0);

/** Whether the village already has this helper, placed or in the box. */
export const hasHelper = (world: World, id: CraftId): boolean =>
  HELPERS.includes(id) && (world.decoBox[id as DecoKind] > 0 || world.decorations.some((d) => d.kind === id));

export function canCraft(world: World, id: CraftId): boolean {
  const { wood, stone, gems, coins } = CRAFTS[id];
  return workshopOpen(world) && !hasHelper(world, id) && inBasket(world, 'wood') >= wood && inBasket(world, 'stone') >= stone && gemsOf(world) >= gems && world.coins >= coins;
}

/** Cheap gems go first, and golden ones last of all. */
function useGems(world: World, count: number): void {
  const cheapFirst = [...GEM_IDS].sort((a, b) => TREASURES[a].sellPrice - TREASURES[b].sellPrice);
  for (const pile of ['normal', 'golden'] as const)
    for (const id of cheapFirst) {
      const used = Math.min(count, world.basket[id][pile]);
      world.basket[id][pile] -= used;
      count -= used;
    }
}

/** Makes something and puts it in the player's hand. */
export function craft(world: World, player: Player, id: CraftId): boolean {
  if (!canCraft(world, id)) return false;
  const { wood, stone, gems, coins } = CRAFTS[id];
  world.basket.wood.normal -= wood;
  world.basket.stone.normal -= stone;
  useGems(world, gems);
  world.coins -= coins;
  player.line = null;
  if (id === 'bigSprinkler') {
    world.bigSprinklers++;
    Object.assign(player, { held: 'bigSprinkler', deco: null });
  } else {
    world.decoBox[id]++;
    Object.assign(player, { held: 'decoBox', deco: id });
  }
  return true;
}

/** The collecting cart brings in everything ripe. Golden crops only come to children who pick by hand. */
export function collectCrops(world: World): number {
  const ripe = world.tiles.filter((tile) => tile.crop && isRipe(tile.crop));
  for (const tile of ripe) pickCrop(world, tile, false);
  return ripe.length;
}
