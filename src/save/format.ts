import { CROP_IDS } from '../data/crops';
import { IDEAS } from '../data/ideas';
import { SPOTS } from '../data/layout';
import { ripeAt, WET_TICKS } from '../sim/farming';
import { MAX_AVATARS } from '../sim/players';
import { DAY } from '../sim/time';
import type { World } from '../sim/types';
import { makeTiles } from '../sim/world';

export interface SaveFile {
  format: 'village-game';
  version: 1;
  savedAt: number;
  /** Small JPEG as a data address, or empty. */
  picture: string;
  world: World;
}

export class SaveError extends Error {
  constructor(readonly reason: 'damaged' | 'newer' | 'notOurs') {
    super(`Cannot read this village: ${reason}`);
  }
}

type Dict = Record<string, unknown>;
const GIFTS = ['goldenCrown', 'sprinklerCap', 'partyHat'];
const VILLAGERS = ['shopkeeper', 'gardener', 'child', 'newcomer'];
const LOOKS = ['skin', 'face', 'hair', 'hairColor', 'top', 'topColor', 'bottom', 'bottomColor', 'shoes', 'shoesColor'];

const isDict = (value: unknown): value is Dict => typeof value === 'object' && value !== null && !Array.isArray(value);
function check(ok: boolean): asserts ok {
  if (!ok) throw new SaveError('damaged');
}
function dict(value: unknown): Dict {
  check(isDict(value));
  return value;
}
function list(value: unknown): unknown[] {
  check(Array.isArray(value));
  return value;
}
const count = (value: unknown, max = Number.MAX_SAFE_INTEGER) =>
  check(Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max);
const finite = (value: unknown) => check(typeof value === 'number' && Number.isFinite(value));
const flag = (value: unknown) => check(typeof value === 'boolean');
const oneOf = (value: unknown, options: readonly unknown[]) => check(options.includes(value));
function uniqueFrom(value: unknown, options: readonly unknown[]) {
  const items = list(value);
  check(new Set(items).size === items.length && items.every((item) => options.includes(item)));
}

function checkTiles(world: Dict) {
  const expected = makeTiles(0, (world.ideas as unknown[]).includes('bigField') ? 6 : 3);
  const tiles = list(world.tiles);
  check(tiles.length === expected.length);
  tiles.forEach((value, i) => {
    const tile = dict(value);
    check(tile.gx === expected[i]!.gx && tile.gz === expected[i]!.gz);
    // Growing times may be tuned later, so too much is trimmed, not refused.
    count(tile.wetTicks);
    tile.wetTicks = Math.min(tile.wetTicks as number, WET_TICKS);
    flag(tile.sprinkler);
    if (tile.crop === null) return;
    const crop = dict(tile.crop);
    const id = CROP_IDS.find((known) => known === crop.id);
    check(id !== undefined && !tile.sprinkler);
    count(crop.growth);
    count(crop.wetGrowth);
    crop.growth = Math.min(crop.growth as number, ripeAt(id));
    crop.wetGrowth = Math.min(crop.wetGrowth as number, crop.growth as number);
  });
}

function checkAvatars(world: Dict) {
  const avatars = list(world.avatars).map(dict);
  check(avatars.length <= MAX_AVATARS && new Set(avatars.map((a) => a.id)).size === avatars.length);
  for (const avatar of avatars) {
    check(typeof avatar.id === 'string' && typeof avatar.name === 'string' && avatar.name.length <= 20);
    for (const key of LOOKS) count(avatar[key]);
    if (avatar.hat !== null && !GIFTS.includes(avatar.hat as string)) count(avatar.hat);
    if (avatar.extra !== null) count(avatar.extra);
  }
}

/** Villages from before a crop existed simply have none of it. */
function addNewCrops(world: Dict) {
  const [seeds, basket, deeds] = [dict(world.seeds), dict(world.basket), dict(world.deeds)];
  for (const id of ['tomato', 'watermelon']) {
    seeds[id] ??= 0;
    basket[id] ??= { normal: 0, golden: 0 };
  }
  deeds.harvestPumpkin ??= 0;
}

function checkWorld(world: Dict) {
  addNewCrops(world);
  for (const key of ['rng', 'tick', 'day', 'coins', 'sprinklers']) count(world[key]);
  count(world.clock, DAY - 1);
  flag(world.goldenSeen);
  oneOf(world.arrival, ['none', 'pending', 'done']);
  const seeds = dict(world.seeds);
  const basket = dict(world.basket);
  for (const id of CROP_IDS) {
    if (id !== 'carrot') count(seeds[id]);
    const pile = dict(basket[id]);
    count(pile.normal);
    count(pile.golden);
  }
  const deeds = dict(world.deeds);
  for (const key of ['harvest', 'water', 'plant', 'harvestStrawberry', 'harvestPumpkin']) count(deeds[key]);
  uniqueFrom(world.ideas, IDEAS.map((idea) => idea.id));
  uniqueFrom(world.gifts, GIFTS);
  checkTiles(world);
  checkAvatars(world);
  const villagers = list(world.villagers).map(dict);
  uniqueFrom(villagers.map((v) => v.id), VILLAGERS);
  for (const villager of villagers) {
    for (const key of ['x', 'z', 'facing']) finite(villager[key]);
    count(villager.spot, SPOTS.length - 1);
    count(villager.waitTicks);
  }
}

/** Checks a stored village and brings it up to date. Everyone has left it when it loads. */
export function readSave(raw: unknown): SaveFile {
  if (!isDict(raw) || raw.format !== 'village-game') throw new SaveError('notOurs');
  if (typeof raw.version === 'number' && raw.version > 1) throw new SaveError('newer');
  check(raw.version === 1);
  const file = structuredClone(raw);
  finite(file.savedAt);
  check(typeof file.picture === 'string' && (file.picture === '' || file.picture.startsWith('data:image/')));
  const world = dict(file.world);
  checkWorld(world);
  world.players = [];
  return file as unknown as SaveFile;
}

export const exportVillage = (file: SaveFile): string => JSON.stringify(file);

export function importVillage(text: string): SaveFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SaveError('notOurs');
  }
  return readSave(raw);
}

const AWAY_MS = 3 * 24 * 60 * 60 * 1000;
export const WELCOME_COINS = 20;

/** A small present after three real days away. Returns whether there was one. */
export function welcomeBack(world: World, savedAt: number, now: number): boolean {
  if (now - savedAt < AWAY_MS) return false;
  world.coins += WELCOME_COINS;
  return true;
}
