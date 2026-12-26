import { FARM_BOARD, FARM_COLUMN, FARM_DOOR, FARM_FIELD, FARM_OBSTACLES, FARM_PATH, FARM_PRICES, FARMS, type FarmPart, FRONT_HEDGE, type PaintPart, paintsFor, PLOT_WIDTH, PLOTS, plotX, RAINBOW_PAINT, SIDE_GATE } from '../data/farms';
import { dwellingAt } from '../data/house';
import { type Point, TILE, tileCenter } from '../data/layout';
import { type Area, freeIn } from './movement';
import { ownColor, ownerOf } from './packs';
import { regionOf } from './regions';
import type { Farm, Pack, Player, Tile, World } from './types';
import { farmTiles, newFarm } from './world';

export const FARM_AREA: Area = {
  obstacles: FARM_OBSTACLES,
  keepIn: (x, z, radius) => ({
    x: Math.max(FARMS.x0 + radius, Math.min(FARMS.x1 - radius, x)),
    z: Math.max(FARMS.z0 + radius, Math.min(FARMS.z1 - radius, z)),
  }),
};

export const isFarmTile = ({ gx }: Pick<Tile, 'gx'>): boolean => gx >= FARM_COLUMN;

/** Which plot this is, outdoors or inside its house. */
export function plotAt(x: number): number | null {
  const region = regionOf(x);
  if (region === 'farmhouse') return dwellingAt(x) - 1;
  if (region !== 'farms') return null;
  return Math.max(0, Math.min(PLOTS - 1, Math.floor((x - FARMS.x0) / PLOT_WIDTH)));
}
export const farmOf = (world: World, x: number): Farm | undefined => world.farms[plotAt(x) ?? -1];
/** The farm of this character. */
export const ownPlot = (world: World, avatarId: string): number => world.farms.findIndex((farm) => farm.owner === avatarId);

export const farmDoor = (plot: number): Point => ({ x: plotX(plot) + FARM_DOOR.x, z: FARM_DOOR.z });

/** Whoever something that grows here is for: the owner of the farm, or else whoever has this pack. */
export const growerAt = (world: World, x: number, pack: Pack): { by?: string } => {
  const farm = farmOf(world, x);
  return farm ? { by: farm.owner } : ownerOf(world, pack);
};

/** Every character gets the next plot. */
export function addFarm(world: World, owner: string): void {
  if (ownPlot(world, owner) >= 0 || world.farms.length >= PLOTS) return;
  world.tiles.push(...farmTiles(world.farms.length, 0));
  world.farms.push(newFarm(owner));
}

export const nextPrice = (farm: Farm, part: FarmPart): number | undefined => FARM_PRICES[part][farm[part]];

/** A larger field or house, from the purse of its owner. */
export function growFarm(world: World, pack: Pack, player: Player, part: FarmPart): Point | null {
  const plot = ownPlot(world, player.avatarId);
  const farm = world.farms[plot];
  const price = farm && Object.hasOwn(FARM_PRICES, part) ? nextPrice(farm, part) : undefined;
  if (!farm || price === undefined || pack.coins < price) return null;
  pack.coins -= price;
  const before = farmTiles(plot, farm.field).length;
  farm[part]++;
  if (part === 'house') return farmDoor(plot);
  const soil = farmTiles(plot, farm.field).slice(before);
  world.tiles.push(...soil);
  return tileCenter(soil[Math.floor(soil.length / 2)]!);
}

/** Another colour, or null for the owner's own. */
export function paintFarm(world: World, player: Player, part: PaintPart, color: number | null): boolean {
  const farm = world.farms[ownPlot(world, player.avatarId)];
  if (!farm || !Object.hasOwn(farm.paint, part) || (color !== null && !(Number.isInteger(color) && color >= 0 && color < paintsFor(part)))) return false;
  farm.paint[part] = color;
  return true;
}

/** The colour of a fence: on their own farm children choose it, elsewhere it shows whose it is. */
export function fencePaint(world: World, { gx, by }: { gx: number; by?: string }): number | string | undefined {
  const farm = by === undefined ? undefined : farmOf(world, gx);
  return (farm?.owner === by ? farm?.paint.fence : null) ?? ownColor(world, by);
}
export const isRainbow = (paint: number | string | undefined): boolean => paint === RAINBOW_PAINT;

const inLargestField = (x: number, z: number, margin: number): boolean => {
  const at = plotAt(x);
  return farmTiles(at ?? 0, FARM_FIELD.length - 1).some((tile) => {
    const c = tileCenter(tile);
    return Math.max(Math.abs(c.x - x), Math.abs(c.z - z)) <= TILE / 2 + margin;
  });
};

const meadow = new Map<string, boolean>();
/** Whether something may be placed here: not on a path, where the field may grow, or in the way of a door. */
export function isMeadow(gx: number, gz: number): boolean {
  const key = `${gx},${gz}`;
  let answer = meadow.get(key);
  if (answer === undefined) {
    const x = gx - plotX(plotAt(gx) ?? 0);
    const beside = (at: Point, distance: number) => Math.hypot(at.x - x, at.z - gz) > distance;
    answer =
      gz < FRONT_HEDGE.z - 0.4 &&
      freeIn(FARM_AREA, gx, gz, 0.45) &&
      !(gz > FARM_DOOR.z - 0.6 && Math.abs(x - FARM_DOOR.x) < FARM_PATH + 0.4) &&
      beside(FARM_DOOR, 1.3) &&
      beside({ x: FARM_BOARD.x, z: FARM_BOARD.z + 0.8 }, 1.3) &&
      !(Math.min(x, PLOT_WIDTH - x) < 1.4 && Math.abs(gz - SIDE_GATE.z) < SIDE_GATE.half + 0.3) &&
      !inLargestField(gx, gz, 0.4);
    meadow.set(key, answer);
  }
  return answer;
}
