import { GEM_IDS, TREASURES } from '../data/finds';
import { CRAFTS, HELPERS } from '../data/workshop';
import { inBasket } from './bakery';
import { isRipe, pickCrop } from './farming';
import { allPacks, ownerPack, packOf } from './packs';
import type { CraftId, DecoKind, Pack, Player, World } from './types';

/** The workshop opens when the smith lives here. */
export const workshopOpen = (world: World): boolean => world.villagers.some((v) => v.id === 'smith');

export const gemsOf = (pack: Pack): number => GEM_IDS.reduce((sum, id) => sum + inBasket(pack, id), 0);

/** Whether the village already has this helper, placed or in the box. */
export const hasHelper = (world: World, id: CraftId): boolean =>
  HELPERS.includes(id) && (allPacks(world).some((pack) => pack.decoBox[id as DecoKind] > 0) || world.decorations.some((d) => d.kind === id));

export function canCraft(world: World, pack: Pack, id: CraftId): boolean {
  const { wood, stone, gems, coins } = CRAFTS[id];
  return workshopOpen(world) && !hasHelper(world, id) && inBasket(pack, 'wood') >= wood && inBasket(pack, 'stone') >= stone && gemsOf(pack) >= gems && pack.coins >= coins;
}

/** Cheap gems go first, and golden ones last of all. */
function useGems(pack: Pack, count: number): void {
  const cheapFirst = [...GEM_IDS].sort((a, b) => TREASURES[a].sellPrice - TREASURES[b].sellPrice);
  for (const pile of ['normal', 'golden'] as const)
    for (const id of cheapFirst) {
      const used = Math.min(count, pack.basket[id][pile]);
      pack.basket[id][pile] -= used;
      count -= used;
    }
}

/** Makes something and puts it in the player's hand. */
export function craft(world: World, player: Player, id: CraftId): boolean {
  const pack = packOf(world, player);
  if (!canCraft(world, pack, id)) return false;
  const { wood, stone, gems, coins } = CRAFTS[id];
  pack.basket.wood.normal -= wood;
  pack.basket.stone.normal -= stone;
  useGems(pack, gems);
  pack.coins -= coins;
  player.line = null;
  if (id === 'bigSprinkler') {
    pack.bigSprinklers++;
    Object.assign(player, { held: 'bigSprinkler', deco: null });
  } else {
    pack.decoBox[id]++;
    Object.assign(player, { held: 'decoBox', deco: id });
  }
  return true;
}

/** The collecting cart brings everything ripe to whoever planted it. Golden crops only come to children who pick by hand. */
export function collectCrops(world: World, pack: Pack): number {
  const ripe = world.tiles.filter((tile) => tile.crop && isRipe(tile.crop));
  for (const tile of ripe) pickCrop(world, ownerPack(world, tile.crop!, pack), tile, false);
  return ripe.length;
}
