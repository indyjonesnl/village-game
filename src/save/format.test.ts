import { expect, test } from 'vitest';
import { ripeAt, WET_TICKS } from '../sim/farming';
import { isFarmTile } from '../sim/farms';
import { step } from '../sim/step';
import { mine, testAvatar } from '../sim/testing';
import type { IdeaId } from '../sim/types';
import { createWorld, fieldFor } from '../sim/world';
import { exportVillage, importVillage, readSave, SaveError, type SaveFile, welcomeBack } from './format';

const DAY_MS = 86_400_000;
const makeFile = (): SaveFile => {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  mine(world).coins = 12;
  return { format: 'village-game', version: 3, savedAt: 1000, picture: '', world };
};
const reason = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    return error instanceof SaveError ? error.reason : error;
  }
  return 'no error';
};

test('a round trip gives the same village with nobody in it', () => {
  const file = makeFile();
  const back = importVillage(exportVillage(file));
  expect(back).toEqual({ ...file, world: { ...file.world, players: [] } });
});

test('a save from a newer game is recognised', () => {
  expect(reason(() => readSave({ ...makeFile(), version: 4 }))).toBe('newer');
});

test('files that are not villages are refused', () => {
  expect(reason(() => importVillage('hello'))).toBe('notOurs');
  expect(reason(() => importVillage('{"a":1}'))).toBe('notOurs');
  expect(reason(() => importVillage('null'))).toBe('notOurs');
});

const broken: [string, (w: any) => void][] = [
  ['negative coins', (w) => (mine(w).coins = -1)],
  ['half a coin', (w) => (mine(w).coins = 1.5)],
  ['infinite coins', (w) => ((mine(w) as any).coins = null)],
  ['unknown crop', (w) => (w.tiles[0].crop = { id: 'banana', growth: 0, wetGrowth: 0 })],
  ['missing tile', (w) => w.tiles.pop()],
  ['field that does not fit its ideas', (w) => w.ideas.push('bigField')],
  ['unknown idea', (w) => w.ideas.push('rocket')],
  ['idea owned twice', (w) => w.ideas.push('sunflower', 'sunflower')],
  ['a basket that is none', (w) => ((mine(w) as any).basket = 7)],
  ['clock past midnight', (w) => (w.clock = 12000)],
  ['villager without a place', (w) => (w.villagers[0].x = null)],
  ['villager on an unknown path', (w) => (w.villagers[0].spot = 99)],
  ['five characters', (w) => (w.avatars = ['a', 'b', 'c', 'd', 'e'].map(testAvatar))],
  ['character without hair', (w) => delete w.avatars[0].hair],
  ['no world', (w) => Object.keys(w).forEach((key) => delete w[key])],
];
test.each(broken)('damaged: %s', (_, damage) => {
  const file = JSON.parse(JSON.stringify(makeFile()));
  damage(file.world);
  expect(reason(() => readSave(file))).toBe('damaged');
});

test('a village from before tomatoes and watermelons still opens, with nothing lost', () => {
  const file = makeFile();
  const old = JSON.parse(JSON.stringify(file));
  for (const id of ['tomato', 'watermelon']) {
    delete old.world.packs.a.seeds[id];
    delete old.world.packs.a.basket[id];
  }
  delete old.world.deeds.harvestPumpkin;
  expect(readSave(old)).toEqual({ ...file, world: { ...file.world, players: [] } });
});

test.each([['bigField'], ['bigField', 'wideField'], ['bigField', 'wideField', 'hugeField']] as IdeaId[][])('a village with a larger field (%s %s %s) opens again', (...ideas) => {
  const file = makeFile();
  file.world.ideas = ['sunflower', ...ideas.filter(Boolean)];
  file.world.tiles = fieldFor(file.world.ideas);
  expect(readSave(file).world.tiles.filter((t) => !isFarmTile(t))).toEqual(file.world.tiles);
});

test('a kind of flower that did not exist yet simply has none', () => {
  const file = makeFile();
  mine(file.world).picked.redFlower = 3;
  for (const box of [mine(file.world).picked, mine(file.world).flowerSeeds]) delete (box as Partial<typeof box>).rainbowFlower;
  const { picked, flowerSeeds } = readSave(file).world.packs.a!;
  expect([picked.redFlower, picked.rainbowFlower, flowerSeeds.rainbowFlower]).toEqual([3, 0, 0]);
});

test('after shorter growing times an old village still opens', () => {
  const file = makeFile();
  file.world.tiles[0] = { ...file.world.tiles[0]!, wetTicks: 999_999, crop: { id: 'carrot', growth: 999_999, wetGrowth: 999_999 } };
  const [tile] = readSave(file).world.tiles;
  expect(tile).toMatchObject({ wetTicks: WET_TICKS, crop: { growth: ripeAt('carrot'), wetGrowth: ripeAt('carrot') } });
});

test('a present waits after three real days away', () => {
  const coinsAfter = (away: number) => {
    const w = createWorld(1);
    const given = welcomeBack(w, 10 * DAY_MS, 10 * DAY_MS + away);
    expect(given).toBe(mine(w).coins === 20);
    return mine(w).coins;
  };
  expect(coinsAfter(3 * DAY_MS)).toBe(20);
  expect(coinsAfter(400 * DAY_MS)).toBe(20);
  expect(coinsAfter(2 * DAY_MS)).toBe(0);
  expect(coinsAfter(-5 * DAY_MS)).toBe(0);
});

test('a village from before the animals opens with none, and one with animals comes back whole', () => {
  const old = structuredClone(makeFile()) as any;
  for (const key of ['animals', 'fences', 'goods']) delete old.world[key];
  delete old.world.packs.a.fencePieces;
  delete old.world.packs.a.basket.egg;
  delete old.world.packs.a.basket.wool;
  expect(readSave(old).world).toMatchObject({ animals: [], fences: [], goods: [], packs: { a: { fencePieces: 0, basket: { egg: { normal: 0, golden: 0 }, wool: { normal: 0, golden: 0 } } } } });

  const file = makeFile();
  file.world.animals = [{ id: 1, kind: 'bunny', name: 'Mochi', color: 1, x: 1, z: 20, facing: 0, goalX: 1, goalZ: 20, waitTicks: 3, follow: 1, petted: true, fed: 2, days: 1 }];
  file.world.fences = [{ gx: 1, gz: 21 }];
  file.world.goods = [{ id: 'egg', golden: true, x: 1, z: 20 }];
  const { world } = readSave(file);
  expect(world.animals).toEqual([{ ...file.world.animals[0], follow: null }]);
  expect([world.fences, world.goods]).toEqual([file.world.fences, file.world.goods]);
});

test.each([
  ['unknown animal', (w: any) => (w.animals = [{ kind: 'dragon' }])],
  ['fence without a place', (w: any) => (w.fences = [{ gx: 0.5, gz: 1 }])],
  ['unknown goods', (w: any) => (w.goods = [{ id: 'gem', golden: false, x: 0, z: 0 }])],
])('refuses %s', (_, spoil) => {
  const file = makeFile();
  spoil(file.world);
  expect(() => readSave(file)).toThrow(SaveError);
});
