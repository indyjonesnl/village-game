import { ALWAYS_WET_SHARE, CROPS, GOLDEN_CHANCE, WET_HOURS } from '../data/crops';
import { EXTRA_CHANCE, SEASON_GOLD } from '../data/seasons';
import { tileCenter } from '../data/layout';
import { growerAt } from './farms';
import { ownerPack } from './packs';
import { nextRandom } from './rng';
import { inSeason } from './seasons';
import { HOUR } from './time';
import type { Crop, CropId, Pack, Tile, World } from './types';

export const WET_TICKS = WET_HOURS * HOUR;

/** Growth points a crop needs: one per step on dry soil, two on wet. */
export const ripeAt = (id: CropId): number => CROPS[id].dryHours * HOUR;

export const isRipe = (crop: Crop): boolean => crop.growth >= ripeAt(crop.id);

const sprinklersOf = (world: World): Tile[] => world.tiles.filter((tile) => tile.sprinkler);

export function isWet(world: World, index: number, sprinklers = sprinklersOf(world)): boolean {
  const tile = world.tiles[index];
  if (!tile) return false;
  if (tile.wetTicks > 0) return true;
  return sprinklers.some(
    (other) =>
      other !== tile && Math.max(Math.abs(other.gx - tile.gx), Math.abs(other.gz - tile.gz)) <= (other.big ? 2 : 1),
  );
}

/** One step of growing and drying. */
export function growTiles(world: World): void {
  const sprinklers = sprinklersOf(world);
  world.tiles.forEach((tile, index) => {
    const crop = tile.crop;
    if (crop && !isRipe(crop)) {
      const wet = isWet(world, index, sprinklers);
      const points = Math.min(wet ? 2 : 1, ripeAt(crop.id) - crop.growth);
      crop.growth += points;
      if (wet) crop.wetGrowth += points;
    }
    if (tile.wetTicks > 0) tile.wetTicks--;
  });
}

export function plant(world: World, pack: Pack, index: number, crop: CropId): boolean {
  const tile = world.tiles[index];
  if (!tile || tile.crop || tile.sprinkler) return false;
  if (crop !== 'carrot') {
    if (pack.seeds[crop] < 1) return false;
    pack.seeds[crop]--;
    // The cheap ones go into the ground first, so what is left keeps its full worth.
    const { cheap } = pack;
    if (cheap[crop]) cheap[crop]--;
  }
  tile.crop = { id: crop, growth: 0, wetGrowth: 0, ...growerAt(world, tileCenter(tile).x, pack) };
  world.deeds.plant++;
  return true;
}

export function canWater(world: World, index: number): boolean {
  const crop = world.tiles[index]?.crop;
  return !!crop && !isRipe(crop) && !isWet(world, index);
}

export function water(world: World, index: number): boolean {
  if (!canWater(world, index)) return false;
  world.tiles[index]!.wetTicks = WET_TICKS;
  world.deeds.water++;
  return true;
}

/** Puts a ripe crop in this basket and leaves the soil empty. */
export function pickCrop(world: World, pack: Pack, tile: Tile, golden: boolean): void {
  const { id } = tile.crop!;
  pack.basket[id][golden ? 'golden' : 'normal']++;
  world.deeds.harvest++;
  if (id === 'strawberry') world.deeds.harvestStrawberry++;
  if (id === 'pumpkin') world.deeds.harvestPumpkin++;
  tile.crop = null;
}

/** New coins for helping with somebody else's crop. */
export const HELP_COINS = 2;

/** Picks a crop. It goes to whoever planted it; a helper gets a few coins. */
export function harvest(world: World, pack: Pack, index: number): { crop: CropId; golden: boolean; extra: boolean; helped?: true } | null {
  const tile = world.tiles[index];
  const crop = tile?.crop;
  if (!tile || !crop || !isRipe(crop)) return null;
  const wetShare = crop.wetGrowth / ripeAt(crop.id);
  // Always roll, so the village's random sequence does not depend on the lesson below.
  const season = inSeason(world, crop.id);
  const lucky = nextRandom(world) < GOLDEN_CHANCE * (season ? SEASON_GOLD : 1) * wetShare;
  const extra = season && nextRandom(world) < EXTRA_CHANCE;
  const lesson = !world.goldenSeen && wetShare >= ALWAYS_WET_SHARE;
  const golden = lucky || lesson;
  if (golden) world.goldenSeen = true;
  const owner = ownerPack(world, crop, pack);
  pickCrop(world, owner, tile, golden);
  if (extra) owner.basket[crop.id].normal++;
  if (owner === pack) return { crop: crop.id, golden, extra };
  pack.coins += HELP_COINS;
  return { crop: crop.id, golden, extra, helped: true };
}
