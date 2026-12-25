import { ALWAYS_WET_SHARE, CROPS, GOLDEN_CHANCE, WET_HOURS } from '../data/crops';
import { EXTRA_CHANCE, SEASON_GOLD } from '../data/seasons';
import { nextRandom } from './rng';
import { inSeason } from './seasons';
import { HOUR } from './time';
import type { Crop, CropId, Tile, World } from './types';

export const WET_TICKS = WET_HOURS * HOUR;

/** Growth points a crop needs: one per step on dry soil, two on wet. */
export const ripeAt = (id: CropId): number => CROPS[id].dryHours * HOUR;

export const isRipe = (crop: Crop): boolean => crop.growth >= ripeAt(crop.id);

export function isWet(world: World, index: number): boolean {
  const tile = world.tiles[index];
  if (!tile) return false;
  if (tile.wetTicks > 0) return true;
  return world.tiles.some(
    (other) =>
      other.sprinkler && other !== tile && Math.max(Math.abs(other.gx - tile.gx), Math.abs(other.gz - tile.gz)) <= (other.big ? 2 : 1),
  );
}

/** One step of growing and drying. */
export function growTiles(world: World): void {
  world.tiles.forEach((tile, index) => {
    const crop = tile.crop;
    if (crop && !isRipe(crop)) {
      const wet = isWet(world, index);
      const points = Math.min(wet ? 2 : 1, ripeAt(crop.id) - crop.growth);
      crop.growth += points;
      if (wet) crop.wetGrowth += points;
    }
    if (tile.wetTicks > 0) tile.wetTicks--;
  });
}

export function plant(world: World, index: number, crop: CropId): boolean {
  const tile = world.tiles[index];
  if (!tile || tile.crop || tile.sprinkler) return false;
  if (crop !== 'carrot') {
    if (world.seeds[crop] < 1) return false;
    world.seeds[crop]--;
    // The cheap ones go into the ground first, so what is left keeps its full worth.
    const { cheap } = world.bargain;
    if (cheap[crop]) cheap[crop]--;
  }
  tile.crop = { id: crop, growth: 0, wetGrowth: 0 };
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

/** Puts a ripe crop in the basket and leaves the soil empty. */
export function pickCrop(world: World, tile: Tile, golden: boolean): void {
  const { id } = tile.crop!;
  world.basket[id][golden ? 'golden' : 'normal']++;
  world.deeds.harvest++;
  if (id === 'strawberry') world.deeds.harvestStrawberry++;
  if (id === 'pumpkin') world.deeds.harvestPumpkin++;
  tile.crop = null;
}

export function harvest(world: World, index: number): { crop: CropId; golden: boolean; extra: boolean } | null {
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
  pickCrop(world, tile, golden);
  if (extra) world.basket[crop.id].normal++;
  return { crop: crop.id, golden, extra };
}
