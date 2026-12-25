import { mine } from './testing';
import { expect, test } from 'vitest';
import { CROP_IDS, CROPS } from '../data/crops';
import { growTiles, harvest, isRipe, isWet, plant, water } from './farming';
import { DAY, HOUR } from './time';
import type { World } from './types';
import { createWorld as newVillage } from './world';

/** In summer, so a carrot is an ordinary crop. */
const createWorld = (seed: number): World => ({ ...newVillage(seed), calendar: 5 });

const grow = (w: World, steps: number) => {
  for (let i = 0; i < steps; i++) growTiles(w);
};
const ripe = (w: World, index: number) => isRipe(w.tiles[index]!.crop!);

test('a dry carrot ripens in exactly 12 hours', () => {
  const w = createWorld(1);
  plant(w, mine(w), 0, 'carrot');
  grow(w, 12 * HOUR - 1);
  expect(ripe(w, 0)).toBe(false);
  grow(w, 1);
  expect(ripe(w, 0)).toBe(true);
});

test('a watered carrot ripens in exactly 6 hours', () => {
  const w = createWorld(1);
  plant(w, mine(w), 0, 'carrot');
  water(w, 0);
  grow(w, 6 * HOUR - 1);
  expect(ripe(w, 0)).toBe(false);
  grow(w, 1);
  expect(ripe(w, 0)).toBe(true);
});

test('crop values match the design', () => {
  expect(CROPS).toEqual({
    carrot: { seedPrice: 0, sellPrice: 5, dryHours: 12 },
    sunflower: { seedPrice: 5, sellPrice: 12, dryHours: 16 },
    wheat: { seedPrice: 8, sellPrice: 18, dryHours: 18 },
    strawberry: { seedPrice: 10, sellPrice: 25, dryHours: 24 },
    tomato: { seedPrice: 15, sellPrice: 40, dryHours: 32 },
    cabbage: { seedPrice: 18, sellPrice: 50, dryHours: 40 },
    pumpkin: { seedPrice: 20, sellPrice: 60, dryHours: 48 },
    watermelon: { seedPrice: 30, sellPrice: 90, dryHours: 60 },
    pineapple: { seedPrice: 40, sellPrice: 125, dryHours: 72 },
  });
});

test('dearer seeds take longer and always earn more, also per hour', () => {
  const paid = CROP_IDS.slice(1).map((id) => CROPS[id]);
  for (const [i, crop] of paid.entries()) {
    const before = paid[i - 1];
    if (!before) continue;
    expect(crop.seedPrice).toBeGreaterThan(before.seedPrice);
    expect(crop.dryHours).toBeGreaterThan(before.dryHours);
    expect((crop.sellPrice - crop.seedPrice) / crop.dryHours).toBeGreaterThan((before.sellPrice - before.seedPrice) / before.dryHours);
  }
});

test('watering lasts 12 hours', () => {
  const w = createWorld(1);
  mine(w).seeds.pumpkin = 1;
  plant(w, mine(w), 0, 'pumpkin');
  water(w, 0);
  grow(w, 5999);
  expect(isWet(w, 0)).toBe(true);
  grow(w, 1);
  expect(isWet(w, 0)).toBe(false);
});

test('a ripe crop waits forever', () => {
  const w = createWorld(1);
  plant(w, mine(w), 0, 'carrot');
  grow(w, 12 * HOUR);
  const before = structuredClone(w.tiles[0]!.crop);
  grow(w, 100 * DAY);
  expect(w.tiles[0]!.crop).toEqual(before);
});

test('an unwatered crop still ripens and is never golden', () => {
  const w = createWorld(1);
  for (let i = 0; i < 200; i++) {
    plant(w, mine(w), 0, 'carrot');
    grow(w, 12 * HOUR);
    expect(harvest(w, mine(w), 0)).toEqual({ crop: 'carrot', golden: false, extra: false });
  }
  expect(w.goldenSeen).toBe(false);
});

test('the first well watered crop is golden, even when watered a moment late', () => {
  const w = createWorld(1);
  plant(w, mine(w), 0, 'carrot');
  grow(w, 200);
  water(w, 0);
  grow(w, 6 * HOUR);
  expect(harvest(w, mine(w), 0)).toEqual({ crop: 'carrot', golden: true, extra: false });
  expect(w.goldenSeen).toBe(true);
  expect(mine(w).basket.carrot).toEqual({ normal: 0, golden: 1 });
});

test('later watered crops are golden about 15% of the time', () => {
  const w = createWorld(7);
  w.goldenSeen = true;
  let golden = 0;
  for (let i = 0; i < 10000; i++) {
    w.tiles[0]!.crop = { id: 'carrot', growth: 6000, wetGrowth: 6000 };
    if (harvest(w, mine(w), 0)!.golden) golden++;
  }
  expect(golden).toBeGreaterThan(1300);
  expect(golden).toBeLessThan(1700);
});

test('an unripe crop cannot be removed', () => {
  const w = createWorld(1);
  plant(w, mine(w), 0, 'carrot');
  grow(w, 100);
  const before = structuredClone(w);
  expect(harvest(w, mine(w), 0)).toBeNull();
  expect(w).toEqual(before);
});

test('paid crops need a seed, carrots never do', () => {
  const w = createWorld(1);
  expect(plant(w, mine(w), 0, 'pumpkin')).toBe(false);
  mine(w).seeds.pumpkin = 1;
  expect(plant(w, mine(w), 0, 'pumpkin')).toBe(true);
  expect(mine(w).seeds.pumpkin).toBe(0);
  expect(plant(w, mine(w), 1, 'carrot')).toBe(true);
});

test('planting never replaces a crop or a sprinkler', () => {
  const w = createWorld(1);
  plant(w, mine(w), 0, 'carrot');
  w.tiles[1]!.sprinkler = true;
  expect(plant(w, mine(w), 0, 'carrot')).toBe(false);
  expect(plant(w, mine(w), 1, 'carrot')).toBe(false);
});

test('a sprinkler keeps exactly its 8 neighbours wet', () => {
  const w = createWorld(1);
  const centre = w.tiles.findIndex((t) => t.gx === 1 && t.gz === 1);
  w.tiles[centre]!.sprinkler = true;
  const wet = w.tiles.flatMap((t, i) => (isWet(w, i) ? [[t.gx, t.gz]] : []));
  expect(wet).toEqual([[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]]);
});

test('water only counts for a dry, growing crop', () => {
  const w = createWorld(1);
  expect(water(w, 0)).toBe(false);
  plant(w, mine(w), 0, 'carrot');
  expect(water(w, 0)).toBe(true);
  expect(water(w, 0)).toBe(false);
  grow(w, 6 * HOUR);
  w.tiles[0]!.wetTicks = 0;
  expect(water(w, 0)).toBe(false);
  expect(w.deeds).toEqual({ harvest: 0, water: 1, plant: 1, harvestStrawberry: 0, harvestPumpkin: 0, hearts: 0, cosy: 0, finds: 0, insects: 0, materials: 0 });
});

test('a second harvest of the same tile gives nothing', () => {
  const w = createWorld(1);
  w.tiles[0]!.crop = { id: 'strawberry', growth: 24 * HOUR, wetGrowth: 0 };
  expect(harvest(w, mine(w), 0)).not.toBeNull();
  expect(harvest(w, mine(w), 0)).toBeNull();
  expect(mine(w).basket.strawberry.normal).toBe(1);
  expect(w.deeds).toMatchObject({ harvest: 1, harvestStrawberry: 1, harvestPumpkin: 0 });
  w.tiles[0]!.crop = { id: 'pumpkin', growth: 48 * HOUR, wetGrowth: 0 };
  harvest(w, mine(w), 0);
  expect(w.deeds).toMatchObject({ harvest: 2, harvestStrawberry: 1, harvestPumpkin: 1 });
});
