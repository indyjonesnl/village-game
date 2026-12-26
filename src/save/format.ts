import { ANIMAL_KINDS, MAX_ANIMALS, MAX_FENCES, MAX_GOODS, RAINBOW } from '../data/animals';
import { BAKE_IDS, MAX_OVENS } from '../data/bakery';
import { FRIEND_IDS, HEART_POINTS, MAX_HEARTS } from '../data/friends';
import { CROP_IDS } from '../data/crops';
import { IDEAS } from '../data/ideas';
import { EGGS, ORNAMENT_PLACES, ORNAMENTS } from '../data/festivals';
import { SEASON_IDS } from '../data/seasons';
import { FORAGE_IDS, KNOCKS, LOG_TREES, MAX_FORAGE } from '../data/forest';
import { ORES, TAPS } from '../data/mountains';
import { CRYSTAL_IDS, FIND_IDS, INSECTS, SEA_IDS, SHELL_IDS } from '../data/finds';
import { MAX_SHELLS } from '../data/beach';
import { CHESTS, ISLAND_PALMS, MAX_CORALS, SHAKES } from '../data/island';
import { BALL_STARTS, MAX_CRYSTALS, SNOWMAN_SPOTS } from '../data/snow';
import { TRUST, WILD_KINDS } from '../data/wild';
import { FLOWER_IDS, MAX_FLOWERS } from '../data/flowers';
import { LESSONS, MAX_LEVEL } from '../data/school';
import { DECO_COLORS, COSY_KINDS, DECO_KINDS, MAX_DECORATIONS } from '../data/decorations';
import { FARM_COLUMN, FARM_PRICES, PAINT_PARTS, paintsFor } from '../data/farms';
import { FLOORS, INDOOR_X, ROOMS, WALLPAPERS } from '../data/house';
import { INTERIORS } from '../data/interiors';
import { PLACES, SPOTS } from '../data/layout';
import { fits } from '../sim/decorations';
import { SHOWER_TICKS } from '../sim/weather';
import { isSeed, PRODUCT_IDS } from '../sim/economy';
import { ripeAt, WET_TICKS } from '../sim/farming';
import { stash } from '../sim/goods';
import { isGrass } from '../sim/ground';
import { ownerPack } from '../sim/packs';
import { freeMark, MAX_AVATARS } from '../sim/players';
import { regionOf } from '../sim/regions';
import { DAY } from '../sim/time';
import type { Avatar, Pack, World } from '../sim/types';
import { farmTiles, fieldFor, newBalls, newFarm, newFriend, newHome, newPack, newParty, newSchool, newSnowmen, noChests, noFestivals, noPalms } from '../sim/world';

export interface SaveFile {
  format: 'village-game';
  version: 3;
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
const GIFTS = ['goldenCrown', 'sprinklerCap', 'partyHat', 'rainbowHat', 'butterflyHat', 'starHat', 'chefHat', 'nightCap', 'houseHat', 'sailorHat', 'fishHat', 'petalHat', 'gradCap', 'ladybirdHat', 'minerHat', 'gemCrown', 'penguinHat', 'parrotHat', 'chickHat', 'rocketHat', 'pumpkinHat', 'treeHat'];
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

/** Every character has a farm; those of older villages are new. */
function checkFarms(world: Dict) {
  const owners = list(world.avatars).map((a) => dict(a).id as string);
  const farms = list((world.farms ??= [])).map(dict);
  check(new Set(farms.map((f) => f.owner)).size === farms.length && farms.every((f) => owners.includes(f.owner as string)));
  for (const farm of farms) {
    count(farm.field, FARM_PRICES.field.length);
    count(farm.house, FARM_PRICES.house.length);
    const rooms = list(farm.rooms).map(dict);
    check(rooms.length === ROOMS.length);
    for (const room of rooms) {
      count(room.wall, WALLPAPERS.length - 1);
      count(room.floor, FLOORS.length - 1);
    }
    const paint = isDict(farm.paint) ? farm.paint : {};
    farm.paint = Object.fromEntries(PAINT_PARTS.map((part) => [part, Number.isInteger(paint[part]) && (paint[part] as number) >= 0 && (paint[part] as number) < paintsFor(part) ? paint[part] : null]));
  }
  for (const owner of owners) if (!farms.some((f) => f.owner === owner)) farms.push(newFarm(owner) as unknown as Dict);
  world.farms = farms;
}

function checkTiles(world: Dict) {
  const all = list(world.tiles).map(dict);
  const plots = list(world.farms).map((farm, plot) => farmTiles(plot, dict(farm).field as number));
  const expected = [...fieldFor(world.ideas as unknown[]), ...plots.flat()];
  // In a village that is being played, soil lies in the order in which it was added.
  const land = all.filter((tile) => Number(tile.gx) >= FARM_COLUMN);
  const found = new Map(land.map((tile) => [`${tile.gx},${tile.gz}`, tile]));
  const onFarms = plots.flatMap((tiles) => (tiles.some((t) => found.has(`${t.gx},${t.gz}`)) ? tiles.flatMap((t) => found.get(`${t.gx},${t.gz}`) ?? []) : tiles));
  check(land.length <= onFarms.length && found.size === land.length);
  const tiles: unknown[] = [...all.filter((tile) => !land.includes(tile)), ...onFarms];
  world.tiles = tiles;
  check(tiles.length === expected.length);
  tiles.forEach((value, i) => {
    const tile = dict(value);
    check(tile.gx === expected[i]!.gx && tile.gz === expected[i]!.gz);
    // Growing times may be tuned later, so too much is trimmed, not refused.
    count(tile.wetTicks);
    tile.wetTicks = Math.min(tile.wetTicks as number, WET_TICKS);
    flag(tile.sprinkler);
    if (tile.big !== undefined) check(tile.big === true && tile.sprinkler === true);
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
  // Characters from before emblems get the first ones that are free.
  const marked: Avatar[] = [];
  for (const avatar of avatars as unknown as Avatar[]) {
    avatar.emblem = freeMark(marked, 'emblem', avatar.emblem ?? marked.length);
    avatar.color = freeMark(marked, 'color', avatar.color ?? marked.length);
    marked.push(avatar);
  }
}

/** Villages from before something existed simply have none of it. */
function addNewThings(world: Dict) {
  const deeds = dict(world.deeds);
  for (const key of ['animals', 'fences', 'goods', 'decorations', 'cosy', 'oven', 'shells', 'found', 'given', 'flowers', 'forage', 'logs', 'rocks', 'crystals', 'wild', 'corals']) world[key] ??= [];
  // They fly in again by themselves.
  world.insects = [];
  const logs = list(world.logs);
  world.logs = LOG_TREES.map((_, i) => logs[i] ?? 0);
  const rocks = list(world.rocks);
  world.rocks = ORES.map((_, i) => rocks[i] ?? 0);
  world.dull ??= 0;
  for (const key of ['calendar', 'rain', 'donations']) if (!Number.isSafeInteger(world[key]) || (world[key] as number) < 0) world[key] = 0;
  world.rain = Math.min(world.rain as number, SHOWER_TICKS);
  world.snowballs ??= newBalls();
  world.snowmen ??= newSnowmen();
  world.snowmanDay ??= 0;
  world.chests ??= noChests();
  world.palms ??= noPalms();
  deeds.harvestPumpkin ??= 0;
  deeds.hearts ??= 0;
  deeds.cosy = list(world.cosy).length;
  deeds.finds = list(world.found).length;
  deeds.insects = list(world.found).filter((id) => typeof id === 'string' && id in INSECTS).length;
  // Wood that was saved up before the mountains existed was collected by hand too.
  if (deeds.materials === undefined) {
    const wood = dict(dict(dict(world.chest).basket).wood);
    count(wood.normal);
    deeds.materials = wood.normal;
  }
  world.home ??= newHome();
  world.school ??= newSchool();
  const friends = dict((world.friends ??= {}));
  for (const id of FRIEND_IDS) {
    friends[id] ??= newFriend();
    dict(friends[id]).treated = dict(friends[id]).treated === true;
  }
  const item = isDict(world.bargain) ? world.bargain.item : null;
  world.bargain = { item: isSeed(item) ? item : null };
  if (!isDict(world.savings)) world.savings = {};
}

const PACK_KEYS = Object.keys(newPack()) as (keyof Pack)[];

/** Before the backpacks everything was shared: all of it goes into the chest. */
function toChest(world: Dict) {
  const chest: Dict = {};
  for (const key of PACK_KEYS) {
    if (world[key] !== undefined) chest[key] = world[key];
    delete world[key];
  }
  if (isDict(world.bargain)) chest.cheap = world.bargain.cheap;
  world.chest = chest;
  world.packs = {};
}

/** Checks a pack, and adds what did not exist yet when it was saved. */
function readPack(value: unknown): Dict {
  const pack = dict(value);
  const empty = newPack();
  for (const key of ['bigSprinklers', 'fencePieces']) pack[key] ??= 0;
  for (const key of ['coins', 'sprinklers', 'bigSprinklers', 'fencePieces']) count(pack[key]);
  for (const key of ['seeds', 'decoBox', 'flowerSeeds', 'picked'] as const) {
    const had = dict(pack[key] ?? {});
    pack[key] = Object.fromEntries(Object.keys(empty[key]).map((id) => [id, had[id] ?? 0]));
    for (const n of Object.values(dict(pack[key]))) count(n);
  }
  const had = dict(pack.basket);
  pack.basket = Object.fromEntries(PRODUCT_IDS.map((id) => [id, had[id] ?? { normal: 0, golden: 0 }]));
  for (const pile of Object.values(dict(pack.basket)).map(dict)) {
    count(pile.normal);
    count(pile.golden);
  }
  const cheap = isDict(pack.cheap) ? pack.cheap : {};
  pack.cheap = Object.fromEntries(Object.entries(cheap).filter(([id, n]) => isSeed(id) && Number.isSafeInteger(n) && (n as number) > 0));
  return pack;
}

function checkPacks(world: Dict) {
  const ids = list(world.avatars).map((a) => dict(a).id as string);
  world.chest = readPack(world.chest);
  const packs = dict(world.packs);
  world.packs = Object.fromEntries(ids.map((id) => [id, readPack(packs[id] ?? newPack())]));
  // What belongs to nobody we know is for whoever picks it up.
  const crops = list(world.tiles).flatMap((tile) => dict(tile).crop ?? []);
  for (const things of [world.tiles, crops, world.fences, world.decorations, world.flowers, world.animals, world.oven, world.goods])
    for (const thing of list(things).map(dict)) if (!ids.includes(thing.by as string)) delete thing.by;
  const savings = dict(world.savings);
  world.savings = Object.fromEntries(IDEAS.flatMap(({ id, coins }) => (Number.isSafeInteger(savings[id]) && (savings[id] as number) > 0 && !list(world.ideas).includes(id) ? [[id, Math.min(savings[id] as number, coins)]] : [])));
}

function checkFriends(world: Dict) {
  for (const id of FRIEND_IDS) {
    const friend = dict(dict(world.friends)[id]);
    count(friend.points, MAX_HEARTS * HEART_POINTS);
    flag(friend.hello);
    flag(friend.gifted);
    if (friend.wish === null) continue;
    const wish = dict(friend.wish);
    oneOf(wish.item, PRODUCT_IDS);
    count(wish.count, 9);
  }
  const oven = list(world.oven).map(dict);
  check(oven.length <= MAX_OVENS);
  for (const item of oven) {
    oneOf(item.id, BAKE_IDS);
    flag(item.golden);
    count(item.ticks);
  }
}

function checkFinds(world: Dict) {
  uniqueFrom(world.found, FIND_IDS);
  uniqueFrom(world.given, list(world.found));
  const shells = list(world.shells).map(dict);
  check(shells.length <= MAX_SHELLS);
  for (const shell of shells) {
    oneOf(shell.id, SHELL_IDS);
    flag(shell.golden);
    finite(shell.x);
    finite(shell.z);
  }
  for (const knocks of list(world.logs)) count(knocks, KNOCKS);
  for (const taps of list(world.rocks)) count(taps, TAPS);
  const forage = list(world.forage).map(dict);
  check(forage.length <= MAX_FORAGE);
  for (const item of forage) {
    oneOf(item.id, FORAGE_IDS);
    finite(item.x);
    finite(item.z);
  }
}

/** What comes back every morning anyway is made anew when it is damaged, instead of refusing the village. */
function mend(world: Dict, key: string, fresh: () => unknown, inspect: (items: unknown[]) => void) {
  try {
    inspect(list(world[key]));
  } catch {
    world[key] = fresh();
  }
}
const lying = (ids: readonly string[], max: number) => (items: unknown[]) => {
  check(items.length <= max);
  for (const item of items.map(dict)) {
    oneOf(item.id, ids);
    flag(item.golden);
    finite(item.x);
    finite(item.z);
  }
};

function checkSnow(world: Dict) {
  mend(world, 'crystals', () => [], lying(CRYSTAL_IDS, MAX_CRYSTALS));
  mend(world, 'snowballs', newBalls, (balls) => {
    check(balls.length === BALL_STARTS.length);
    for (const ball of balls.map(dict)) for (const key of ['x', 'z', 'r']) finite(ball[key]);
  });
  mend(world, 'snowmen', newSnowmen, (snowmen) => {
    check(snowmen.length === SNOWMAN_SPOTS.length);
    for (const snowman of snowmen.map(dict)) {
      for (const sizes of [list(snowman.balls), list(snowman.next ?? [])]) {
        check(sizes.length <= 3);
        sizes.forEach(finite);
      }
      if (snowman.hat !== null && !GIFTS.includes(snowman.hat as string)) count(snowman.hat);
    }
  });
  mend(world, 'wild', () => [], (items) => {
    const wild = items.map(dict);
    uniqueFrom(wild.map((a) => a.kind), WILD_KINDS);
    for (const animal of wild) {
      for (const key of ['x', 'z', 'facing', 'goalX', 'goalZ']) finite(animal[key]);
      count(animal.waitTicks);
      count(animal.trust, TRUST);
      flag(animal.fed);
      for (const { name, color } of list(animal.known ?? []).map(dict)) {
        check(typeof name === 'string' && name.length <= 20);
        count(color, RAINBOW);
      }
    }
  });
  count(world.snowmanDay);
}

/** A festival that cannot be read simply starts again. */
function checkParty(world: Dict) {
  try {
    const party = dict(world.party);
    for (const key of ['started', 'thanked', 'lit']) flag(party[key]);
    count(party.found, EGGS);
    count(party.hangs);
    const eggs = list(party.eggs).map(dict);
    check(eggs.length <= EGGS);
    for (const egg of eggs) {
      finite(egg.x);
      finite(egg.z);
      count(egg.color, DECO_COLORS.length - 1);
    }
    uniqueFrom(party.soup, CROP_IDS);
    check(list(party.hung).length <= ORNAMENT_PLACES);
    for (const kind of list(party.hung)) count(kind, ORNAMENTS.length - 1);
    check(list(party.opened).every((id) => typeof id === 'string'));
  } catch {
    world.party = newParty();
  }
  const partied = isDict(world.partied) ? world.partied : {};
  world.partied = noFestivals();
  for (const id of SEASON_IDS) if (Number.isSafeInteger(partied[id]) && (partied[id] as number) > 0) (world.partied as Dict)[id] = partied[id];
}

function checkIsland(world: Dict) {
  mend(world, 'corals', () => [], lying(SEA_IDS, MAX_CORALS));
  mend(world, 'chests', noChests, (chests) => {
    check(chests.length === CHESTS.length);
    chests.forEach(flag);
  });
  mend(world, 'palms', noPalms, (palms) => {
    check(palms.length === ISLAND_PALMS.length);
    for (const shakes of palms) count(shakes, SHAKES);
  });
}

function checkFlowers(world: Dict) {
  const flowers = list(world.flowers).map(dict);
  check(flowers.length <= MAX_FLOWERS && new Set(flowers.map((f) => `${f.gx},${f.gz}`)).size === flowers.length);
  for (const flower of flowers) {
    oneOf(flower.kind, FLOWER_IDS);
    check(Number.isInteger(flower.gx) && Number.isInteger(flower.gz));
    flag(flower.bloom);
    flag(flower.wet);
    count(flower.tries);
  }
}

function checkSchool(world: Dict) {
  const school = dict(world.school);
  count(school.stars);
  count(school.mornings);
  for (const pupil of Object.values(dict(school.pupils)))
    for (const [game, value] of Object.entries(dict(pupil))) {
      oneOf(game, LESSONS);
      const progress = dict(value);
      count(progress.level, MAX_LEVEL);
      count(progress.good);
      count(progress.hard);
    }
}

function checkAnimals(world: Dict) {
  const [animals, fences, goods] = [list(world.animals).map(dict), list(world.fences).map(dict), list(world.goods).map(dict)];
  check(animals.length <= MAX_ANIMALS && fences.length <= MAX_FENCES && goods.length <= MAX_GOODS);
  check(new Set(animals.map((a) => a.id)).size === animals.length);
  check(new Set(fences.map((f) => `${f.gx},${f.gz}`)).size === fences.length);
  animals.forEach((animal, index) => {
    oneOf(animal.kind, ANIMAL_KINDS);
    check(typeof animal.name === 'string' && animal.name.length <= 20);
    count(animal.color, RAINBOW);
    for (const key of ['x', 'z', 'facing', 'goalX', 'goalZ']) finite(animal[key]);
    for (const key of ['id', 'waitTicks', 'days']) count(animal[key]);
    flag(animal.petted);
    count(animal.fed, 2);
    // Children start in the village, so an animal that was shopping with them does too.
    if (typeof animal.follow === 'number' && regionOf(Number(animal.x)) in INTERIORS) {
      const at = { x: PLACES.spawn0.x + (index % 3) * 0.7, z: PLACES.spawn0.z };
      Object.assign(animal, { ...at, goalX: at.x, goalZ: at.z });
    }
    animal.follow = null;
  });
  for (const fence of fences) check(Number.isInteger(fence.gx) && Number.isInteger(fence.gz));
  for (const good of goods) {
    oneOf(good.id, [...PRODUCT_IDS, ...FLOWER_IDS]);
    flag(good.golden);
    finite(good.x);
    finite(good.z);
  }
}

function checkDecorations(world: Dict) {
  const pieces = list(world.decorations).map(dict);
  check(pieces.length <= MAX_DECORATIONS && new Set(pieces.map((d) => d.id)).size === pieces.length);
  for (const piece of pieces) {
    oneOf(piece.kind, DECO_KINDS);
    check(Number.isInteger(piece.gx) && Number.isInteger(piece.gz));
    count(piece.id);
    count(piece.turn, 3);
    count(piece.color, DECO_COLORS.length - 1);
    if (piece.off !== undefined) check(piece.off === true);
  }
  uniqueFrom(world.cosy, COSY_KINDS);
  const home = dict(world.home);
  uniqueFrom(home.walls, WALLPAPERS.map((_, i) => i));
  uniqueFrom(home.floors, FLOORS.map((_, i) => i));
  const rooms = list(home.rooms).map(dict);
  check(rooms.length === ROOMS.length);
  for (const room of rooms) {
    oneOf(room.wall, list(home.walls));
    oneOf(room.floor, list(home.floors));
  }
}

/** The village itself may change between versions: what no longer fits goes back to its owner. */
function tidyGround(world: World) {
  const packFor = (thing: { by?: string }) => ownerPack(world, thing, world.chest);
  world.fences = world.fences.filter((f) => {
    if (isGrass(f.gx, f.gz)) return true;
    packFor(f).fencePieces++;
    return false;
  });
  world.decorations = world.decorations.filter((d) => {
    if (fits(world, d.kind, d.gx, d.gz, d.turn)) return true;
    packFor(d).decoBox[d.kind]++;
    return false;
  });
  world.flowers = world.flowers.filter((flower) => {
    if (isGrass(flower.gx, flower.gz)) return true;
    packFor(flower).flowerSeeds[flower.kind]++;
    if (flower.bloom) packFor(flower).picked[flower.kind]++;
    return false;
  });
  world.goods = world.goods.filter((good) => {
    if (isGrass(Math.round(good.x), Math.round(good.z))) return true;
    stash(packFor(good), good);
    return false;
  });
}

function checkWorld(world: Dict) {
  addNewThings(world);
  for (const key of ['rng', 'tick', 'day', 'dull']) count(world[key]);
  count(world.clock, DAY - 1);
  flag(world.goldenSeen);
  oneOf(world.arrival, ['none', 'pending', 'done']);
  const deeds = dict(world.deeds);
  for (const key of ['harvest', 'water', 'plant', 'harvestStrawberry', 'harvestPumpkin', 'hearts', 'cosy', 'materials']) count(deeds[key]);
  uniqueFrom(world.ideas, IDEAS.map((idea) => idea.id));
  uniqueFrom(world.gifts, GIFTS);
  checkAvatars(world);
  checkFarms(world);
  checkTiles(world);
  checkPacks(world);
  checkAnimals(world);
  checkDecorations(world);
  checkFriends(world);
  checkFinds(world);
  checkFlowers(world);
  checkSnow(world);
  checkIsland(world);
  checkParty(world);
  checkSchool(world);
  const villagers = list(world.villagers).map(dict);
  uniqueFrom(villagers.map((v) => v.id), FRIEND_IDS);
  for (const villager of villagers) {
    for (const key of ['x', 'z', 'facing']) finite(villager[key]);
    count(villager.spot, SPOTS.length - 1);
    count(villager.waitTicks);
    villager.seat = null;
    villager.chat = 0;
    villager.guest = 0;
    villager.visit = null;
    if ((villager.x as number) > INDOOR_X) Object.assign(villager, { x: SPOTS[villager.spot as number]!.x, z: SPOTS[villager.spot as number]!.z });
  }
}

/** Checks a stored village and brings it up to date. Everyone has left it when it loads. */
export function readSave(raw: unknown): SaveFile {
  if (!isDict(raw) || raw.format !== 'village-game') throw new SaveError('notOurs');
  if (typeof raw.version === 'number' && raw.version > 3) throw new SaveError('newer');
  check(raw.version === 1 || raw.version === 2 || raw.version === 3);
  const file = structuredClone(raw);
  finite(file.savedAt);
  check(typeof file.picture === 'string' && (file.picture === '' || file.picture.startsWith('data:image/')));
  const world = dict(file.world);
  if (file.version === 1) toChest(world);
  file.version = 3;
  checkWorld(world);
  world.players = [];
  tidyGround(world as unknown as World);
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

/** A small present for every character after three real days away. Returns whether there was one. */
export function welcomeBack(world: World, savedAt: number, now: number): boolean {
  if (now - savedAt < AWAY_MS) return false;
  const packs = Object.values(world.packs);
  for (const pack of packs.length ? packs : [world.chest]) pack.coins += WELCOME_COINS;
  return true;
}
