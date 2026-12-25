import { expect, test } from 'vitest';
import { CROP_IDS, CROPS } from '../data/crops';
import { SEASON_DAYS, SEASON_IDS, SEASONS } from '../data/seasons';
import { readSave } from '../save/format';
import { shopItems } from './economy';
import { harvest, isWet, plant, ripeAt } from './farming';
import { inSeason, seasonDay, seasonOf } from './seasons';
import { type GameEvent, step } from './step';
import { mine, testAvatar } from './testing';
import { DAY, HOUR, MORNING } from './time';
import type { CropId, World } from './types';
import { createWorld } from './world';

const AUTUMN = 2 * SEASON_DAYS;
const WINTER = 3 * SEASON_DAYS;

const until = (w: World, clock: number): GameEvent[] => {
  const events: GameEvent[] = [];
  do events.push(...step(w, []));
  while (w.clock !== clock);
  return events;
};

const pick = (w: World, crop: CropId, wet = 0) => {
  w.tiles[0]!.crop = { id: crop, growth: ripeAt(crop), wetGrowth: ripeAt(crop) * wet };
  return harvest(w, mine(w), 0)!;
};

test('a village starts on the first day of spring, and each season lasts five mornings', () => {
  const w = createWorld(1);
  expect([seasonOf(w), seasonDay(w)]).toEqual(['spring', 0]);
  const seen: string[] = [];
  const news: GameEvent[] = [];
  for (let i = 0; i < 4 * SEASON_DAYS; i++) {
    news.push(...until(w, MORNING).filter((e) => e.type === 'newSeason'));
    seen.push(`${seasonOf(w)}${seasonDay(w)}`);
  }
  expect(seen.slice(0, 5)).toEqual(['spring1', 'spring2', 'spring3', 'spring4', 'summer0']);
  expect(seen.at(-1)).toBe('spring0');
  expect(news).toEqual(['summer', 'autumn', 'winter', 'spring'].map((season) => ({ type: 'newSeason', season })));
});

test('the season changes in the morning, not at midnight', () => {
  const w = createWorld(1);
  w.calendar = SEASON_DAYS - 1;
  until(w, MORNING - 1);
  expect(seasonOf(w)).toBe('spring');
  step(w, []);
  expect(seasonOf(w)).toBe('summer');
});

test('every crop has a season, and every season has something to sell', () => {
  for (const id of CROP_IDS) expect(SEASON_IDS.some((season) => SEASONS[season].crops.includes(id)), id).toBe(true);
  for (const season of SEASON_IDS) expect(SEASONS[season].crops.length).toBeGreaterThan(1);
});

test('a crop in its season gives one extra about half of the time, others never', () => {
  const w = createWorld(3);
  expect([inSeason(w, 'strawberry'), inSeason(w, 'pumpkin')]).toEqual([true, false]);
  let extra = 0;
  for (let i = 0; i < 2000; i++) if (pick(w, 'strawberry').extra) extra++;
  expect(extra).toBeGreaterThan(900);
  expect(extra).toBeLessThan(1100);
  expect(mine(w).basket.strawberry.normal).toBe(2000 + extra);
  expect(w.deeds.harvestStrawberry).toBe(2000);
  for (let i = 0; i < 200; i++) expect(pick(w, 'pumpkin').extra).toBe(false);
  expect(mine(w).basket.pumpkin.normal).toBe(200);
});

test('golden crops come twice as often in their season', () => {
  const golden = (calendar: number) => {
    const w = createWorld(7);
    w.goldenSeen = true;
    w.calendar = calendar;
    let count = 0;
    for (let i = 0; i < 10000; i++) if (pick(w, 'pumpkin', 1).golden) count++;
    return count;
  };
  expect(golden(0)).toBeLessThan(1700);
  expect(golden(AUTUMN)).toBeGreaterThan(2800);
  expect(golden(AUTUMN)).toBeLessThan(3200);
});

test('nothing withers when the season changes, and everything can be planted all year', () => {
  const w = createWorld(1);
  mine(w).seeds.tomato = 2;
  w.calendar = WINTER - 1;
  plant(w, mine(w), 0, 'tomato');
  until(w, MORNING);
  expect(seasonOf(w)).toBe('winter');
  expect(w.tiles[0]!.crop!.growth).toBeGreaterThan(0);
  expect(plant(w, mine(w), 1, 'tomato')).toBe(true);
});

test('cabbage is sold from the first winter on, and stays', () => {
  const w = createWorld(1);
  expect(shopItems(w)).not.toContain('cabbage');
  w.calendar = WINTER - 1;
  expect(shopItems(w)).not.toContain('cabbage');
  w.calendar = WINTER;
  expect(shopItems(w)).toContain('cabbage');
  w.calendar = WINTER + SEASON_DAYS;
  expect(shopItems(w)).toContain('cabbage');
  expect(CROPS.cabbage.dryHours).toBe(40);
});

/** Plays whole days and counts showers. */
const showers = (calendar: number, days: number, seed = 5) => {
  let count = 0;
  for (let i = 0; i < days; i++) {
    const w = createWorld(seed + i);
    w.calendar = calendar;
    count += until(w, MORNING).filter((e) => e.type === 'rain').length;
  }
  return count;
};

test('showers come in spring only, and never on its first day', () => {
  expect(showers(1, 12)).toBeGreaterThan(3);
  expect(showers(0, 6)).toBe(0);
  expect(showers(SEASON_DAYS + 1, 6)).toBe(0);
  expect(showers(WINTER + 1, 6)).toBe(0);
});

test('a shower waters the whole field and all flowers, also what is planted while it rains', () => {
  const w = createWorld(1);
  w.calendar = 1;
  w.rain = 10;
  w.flowers.push({ kind: 'redFlower', gx: 9, gz: 9, bloom: false, wet: false, tries: 0 });
  step(w, []);
  expect(w.tiles.every((_, i) => isWet(w, i))).toBe(true);
  expect(w.flowers[0]!.wet).toBe(true);
  expect(w.deeds.water).toBe(0);
  for (let i = 0; i < 12; i++) step(w, []);
  expect(w.rain).toBe(0);
});

test('the season is saved; older villages start in spring and odd values do no harm', () => {
  const w = createWorld(1);
  w.calendar = 13;
  w.rain = 20;
  const file = (world: unknown) => ({ format: 'village-game', version: 2, savedAt: 1, picture: '', world });
  const back = readSave(file(w)).world;
  expect([back.calendar, back.rain]).toEqual([13, 20]);
  const old = JSON.parse(JSON.stringify(w));
  for (const key of ['calendar', 'rain']) delete old[key];
  delete old.packs.a?.seeds.cabbage;
  delete old.chest.seeds.cabbage;
  delete old.chest.basket.cabbage;
  const opened = readSave(file(old)).world;
  expect([opened.calendar, opened.rain, opened.chest.seeds.cabbage, opened.chest.basket.cabbage]).toEqual([0, 0, 0, { normal: 0, golden: 0 }]);
  const odd = readSave(file({ ...old, calendar: -3.5, rain: 'wet' })).world;
  expect([odd.calendar, odd.rain, odd.packs]).toEqual([0, 0, opened.packs]);
  expect(DAY / HOUR).toBe(24);
});

test('after sleeping by day there is no sound of rain that has long stopped', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const w = createWorld(seed);
    step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
    w.calendar = 1;
    w.clock = 3500;
    w.players[0]!.inBed = true;
    const rain = step(w, []).filter((e) => e.type === 'rain');
    expect(w.rain > 0 ? rain.length <= 1 : rain.length === 0).toBe(true);
  }
});

test('a village never opens with endless rain', () => {
  const w = createWorld(1);
  w.rain = 1e12;
  expect(readSave({ format: 'village-game', version: 2, savedAt: 1, picture: '', world: w }).world.rain).toBeLessThan(5000);
});
