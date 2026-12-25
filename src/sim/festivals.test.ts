import { expect, test } from 'vitest';
import { DECORATIONS, SHOP_DECOS } from '../data/decorations';
import { EGGS, FESTIVALS, GATHERING, ORNAMENT_PLACES, PARCELS, STAGE } from '../data/festivals';
import { OBSTACLES, pathDistance, PLACES, SPOTS } from '../data/layout';
import { SEASON_DAYS, SEASON_IDS } from '../data/seasons';
import { readSave } from '../save/format';
import { animalFree } from './animals';
import { festivalOf } from './seasons';
import { type Command, type GameEvent, step } from './step';
import { findTarget } from './targeting';
import { packOf } from './packs';
import { mine, testAvatar } from './testing';
import { DAY, HOUR, MORNING } from './time';
import type { SeasonId, World } from './types';
import { createWorld } from './world';

const LAST = SEASON_DAYS - 1;
const file = (world: unknown) => ({ format: 'village-game', version: 2, savedAt: 1, picture: '', world });
const partyDay = (season: SeasonId): number => SEASON_IDS.indexOf(season) * SEASON_DAYS + LAST;

const until = (w: World, clock: number): GameEvent[] => {
  const events: GameEvent[] = [];
  do events.push(...step(w, []));
  while (w.clock !== clock);
  return events;
};

/** A village on the morning of a festival, with one or two children by the crossing. */
function party(season: SeasonId, children = 1, year = 0): { w: World; news: GameEvent[]; act: (...commands: Command[]) => GameEvent[] } {
  const w = createWorld(3);
  w.calendar = partyDay(season) - 1 + year * SEASON_DAYS * 4;
  w.clock = MORNING - 1;
  const joins = (['a', 'b'] as const).slice(0, children).map((id, i): Command => ({ type: 'join', slot: i as 0 | 1, avatar: testAvatar(id) }));
  const news = step(w, joins);
  w.players.forEach((p, i) => Object.assign(p, { x: STAGE.x + (i ? 1 : 0), z: STAGE.z + 1.6, facing: Math.PI }));
  return { w, news, act: (...commands) => step(w, commands) };
}
const types = (events: GameEvent[]) => events.map((e) => e.type);

test('the fifth day of a season is a festival, from morning to morning, and announced a day ahead', () => {
  const w = createWorld(1);
  w.calendar = LAST - 2;
  w.clock = MORNING - 1;
  expect(step(w, [])).toContainEqual({ type: 'partyTomorrow', season: 'spring' });
  expect(festivalOf(w)).toBeNull();
  const news = until(w, MORNING);
  expect(news).toContainEqual({ type: 'party', season: 'spring' });
  expect(festivalOf(w)).toBe('spring');
  until(w, MORNING - 1);
  expect(festivalOf(w)).toBe('spring');
  expect(types(step(w, []))).toContain('newSeason');
  expect(festivalOf(w)).toBeNull();
  expect(w.party.started).toBe(false);
  expect(w.party.eggs).toEqual([]);
});

test('everything of a festival stands on the paths, clear of what is always there', () => {
  for (const { x, z } of [STAGE, ...GATHERING, ...PARCELS]) expect(pathDistance(x, z)).toBeLessThan(0.85);
  for (const o of OBSTACLES) if (o.kind === 'circle') expect(Math.hypot(o.x - STAGE.x, o.z - STAGE.z)).toBeGreaterThan(o.r + STAGE.r + 1);
  for (const place of [PLACES.spawn0, PLACES.spawn1]) expect(Math.hypot(place.x - STAGE.x, place.z - STAGE.z)).toBeGreaterThan(STAGE.r + 0.5);
  for (const { x, z } of GATHERING) expect(Math.hypot(x - STAGE.x, z - STAGE.z)).toBeGreaterThan(STAGE.r + 0.6);
});

test('children walk around what stands on the crossing, and it is gone the next day', () => {
  const { w } = party('autumn');
  const p = w.players[0]!;
  for (let i = 0; i < 60; i++) {
    step(w, [{ type: 'move', slot: 0, x: 0, z: -1 }]);
    expect(Math.hypot(p.x - STAGE.x, p.z - STAGE.z)).toBeGreaterThan(STAGE.r + 0.39);
  }
  w.calendar++;
  Object.assign(p, { x: STAGE.x, z: STAGE.z + 1.5 });
  for (let i = 0; i < 10; i++) step(w, [{ type: 'move', slot: 0, x: 0, z: -1 }]);
  expect(p.z).toBeLessThan(STAGE.z);
});

test('villagers come to the crossing along the paths, and stroll again the next day', () => {
  const { w } = party('autumn');
  w.players = [];
  for (let i = 0; i < 90 * 20; i++) step(w, []);
  for (const v of w.villagers) expect(GATHERING.some((at) => at.x === v.x && at.z === v.z), v.id).toBe(true);
  expect(new Set(w.villagers.map((v) => v.x + ',' + v.z)).size).toBe(w.villagers.length);
  until(w, MORNING);
  for (let i = 0; i < 40 * 20; i++) step(w, []);
  expect(w.villagers.every((v) => GATHERING.some((at) => at.x === v.x && at.z === v.z))).toBe(false);
});

test('after a night in bed everybody is already there', () => {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  w.calendar = partyDay('summer') - 1;
  w.clock = 21 * HOUR;
  w.players[0]!.inBed = true;
  expect(types(step(w, []))).toContain('party');
  expect(w.clock).toBe(MORNING);
  for (const v of w.villagers) expect(GATHERING.some((at) => at.x === v.x && at.z === v.z)).toBe(true);
});

test('villagers walk to the crossing and home again without going through a shop or the pot', () => {
  const through = (o: (typeof OBSTACLES)[number], x: number, z: number) =>
    o.kind === 'circle' ? Math.hypot(x - o.x, z - o.z) < o.r : Math.abs(x - o.x) < o.w / 2 && Math.abs(z - o.z) < o.d / 2;
  for (const start of [0, 2, 3, 7, 11]) {
    const { w } = party('autumn');
    w.players = [];
    const all = ['shopkeeper', 'gardener', 'child', 'newcomer', 'baker', 'curator', 'florist', 'teacher', 'smith'] as const;
    w.villagers = all.map((id) => ({ ...w.villagers[0]!, id, x: SPOTS[start]!.x, z: SPOTS[start]!.z, spot: start, waitTicks: 0 }));
    const bad = new Set<string>();
    const look = (ticks: number) => {
      for (let i = 0; i < ticks; i++) {
        step(w, []);
        for (const v of w.villagers) {
          for (const o of OBSTACLES) if (through(o, v.x, v.z)) bad.add(v.id + ' in ' + JSON.stringify(o));
          if (festivalOf(w) && Math.hypot(v.x - STAGE.x, v.z - STAGE.z) < STAGE.r) bad.add(v.id + ' in the pot');
        }
      }
    };
    look(60 * 20);
    for (const v of w.villagers) expect(GATHERING.some((at) => at.x === v.x && at.z === v.z), v.id).toBe(true);
    w.clock = MORNING - 1;
    look(25 * 20);
    expect([...bad], 'from ' + start).toEqual([]);
  }
});

test('animals do not stroll into what stands on the crossing', () => {
  const { w } = party('winter');
  expect(animalFree(w, STAGE.x, STAGE.z)).toBe(false);
  w.calendar++;
  expect(animalFree(w, STAGE.x, STAGE.z)).toBe(true);
});

test('pressing on after waking up never sleeps through a festival', () => {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  w.calendar = LAST - 1;
  w.clock = 21 * HOUR;
  const p = w.players[0]!;
  Object.assign(p, { x: PLACES.bed.x, z: PLACES.bed.z + 1.5, facing: Math.PI });
  for (let i = 0; i < 60; i++) step(w, [{ type: 'do', slot: 0 }]);
  expect(w.calendar).toBe(LAST);
  expect(p.inBed).toBe(false);
  // After a little walk the bed works again.
  Object.assign(p, { x: p.x, z: p.z + 3 });
  step(w, []);
  Object.assign(p, { x: PLACES.bed.x, z: PLACES.bed.z + 1.5, facing: Math.PI });
  expect(findTarget(w, 0)).toEqual({ kind: 'bed' });
});

test('a nap before joining in ends at the evening of the festival; afterwards it is an ordinary night', () => {
  const { w, act } = party('summer');
  w.clock = 9 * HOUR;
  w.players[0]!.inBed = true;
  act();
  expect(w.clock).toBe(18 * HOUR);
  expect(festivalOf(w)).toBe('summer');
  expect(w.players[0]!.inBed).toBe(false);
  w.players[0]!.inBed = true;
  act();
  expect(w.clock).toBe(MORNING);
  const joined = party('summer');
  joined.w.party.lit = true;
  joined.act({ type: 'rocket', slot: 0, color: 0 });
  joined.w.players[0]!.inBed = true;
  joined.act();
  expect(joined.w.clock).toBe(MORNING);
});

test('spring: no egg lies hidden right behind a building', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const w = createWorld(seed);
    w.calendar = LAST - 1;
    w.clock = MORNING - 1;
    step(w, []);
    expect(w.party.eggs).toHaveLength(EGGS);
    for (const egg of w.party.eggs)
      for (const o of OBSTACLES) if (o.kind === 'box') expect(Math.abs(egg.x - o.x) < o.w / 2 + 0.4 && egg.z < o.z && o.z - o.d / 2 - egg.z < 2).toBe(false);
  }
});

test('spring: twelve eggs lie where children can reach them, and the count is shared', () => {
  const { w, act } = party('spring', 2);
  expect(w.party.eggs).toHaveLength(EGGS);
  const { coins } = mine(w);
  const events: GameEvent[] = [];
  let turn = 0;
  for (const egg of [...w.party.eggs]) {
    const p = w.players[turn++ % 2]!;
    Object.assign(p, { x: egg.x, z: egg.z });
    events.push(...act());
  }
  const found = events.filter((e) => e.type === 'eggFound');
  expect(found.map((e) => e.found)).toEqual(Array.from({ length: EGGS }, (_, i) => i + 1));
  expect(new Set(found.map((e) => e.slot)).size).toBe(2);
  expect(types(events).filter((t) => t === 'allEggs')).toHaveLength(1);
  expect(w.party.eggs).toEqual([]);
  expect(mine(w).coins).toBeGreaterThan(coins);
  expect(events.filter((e) => e.type === 'gift')).toEqual([{ type: 'gift', hat: FESTIVALS.spring.hat }]);
  expect(act({ type: 'do', slot: 0 })).toBeDefined();
});

test('spring: a village full of fences and decorations still has twelve eggs', () => {
  const w = createWorld(9);
  for (let gx = -23; gx < 24; gx++) for (let gz = -23; gz < 24; gz++) w.fences.push({ gx, gz });
  w.calendar = LAST - 1;
  w.clock = MORNING - 1;
  step(w, []);
  expect(w.party.eggs).toHaveLength(EGGS);
});

test('summer: rockets go up from the evening on, or as soon as everybody playing is there', () => {
  const { w, act } = party('summer', 2);
  w.clock = 10 * HOUR;
  Object.assign(w.players[1]!, { x: 10, z: 14 });
  expect(findTarget(w, 0)).toEqual({ kind: 'stage' });
  expect(act({ type: 'do', slot: 0 })).toContainEqual({ type: 'rocketsWait', slot: 0 });
  expect(act({ type: 'rocket', slot: 0, color: 1 })).toEqual([]);
  Object.assign(w.players[1]!, { x: 1, z: -1 });
  expect(act({ type: 'do', slot: 0 })).toContainEqual({ type: 'openMenu', slot: 0, menu: 'party' });
  Object.assign(w.players[1]!, { x: 10, z: 14 });
  const events = act({ type: 'rocket', slot: 0, color: 1 });
  expect(events).toContainEqual({ type: 'rocket', slot: 0, color: 1 });
  expect(events).toContainEqual({ type: 'gift', hat: FESTIVALS.summer.hat });
  expect(types(act({ type: 'rocket', slot: 0, color: 99 }))).not.toContain('rocket');

  const late = party('summer', 2);
  late.w.clock = 18 * HOUR;
  Object.assign(late.w.players[1]!, { x: 10, z: 14 });
  expect(late.act({ type: 'do', slot: 0 })).toContainEqual({ type: 'openMenu', slot: 0, menu: 'party' });
});

test('autumn: every new kind makes the soup better, golden crops are kept, and a bowl is enough to join in', () => {
  const { w, act } = party('autumn');
  mine(w).basket.carrot = { normal: 2, golden: 1 };
  const { coins } = mine(w);
  const first = act({ type: 'soup', slot: 0, crop: 'carrot' });
  expect(first).toContainEqual({ type: 'soupAdded', slot: 0, crop: 'carrot', kinds: 1 });
  expect(first).toContainEqual({ type: 'gift', hat: FESTIVALS.autumn.hat });
  expect(mine(w).basket.carrot).toEqual({ normal: 1, golden: 1 });
  const better = mine(w).coins;
  expect(better).toBeGreaterThan(coins);
  // The other child chose the same crop at the same moment: nothing is lost.
  expect(act({ type: 'soup', slot: 0, crop: 'carrot' })).toEqual([]);
  expect(mine(w).coins).toBe(better);
  expect(mine(w).basket.carrot).toEqual({ normal: 1, golden: 1 });
  mine(w).basket.pumpkin.golden = 1;
  expect(act({ type: 'soup', slot: 0, crop: 'pumpkin' })).toEqual([]);
  expect(mine(w).basket.pumpkin.golden).toBe(1);
  expect(w.party.soup).toEqual(['carrot']);

  const poor = party('autumn');
  const events = poor.act({ type: 'eatSoup', slot: 0 });
  expect(events).toContainEqual({ type: 'soupEaten', slot: 0 });
  expect(events).toContainEqual({ type: 'gift', hat: FESTIVALS.autumn.hat });
});

test('winter: the tree never gets too full, and there is one parcel for each child', () => {
  const { w, act } = party('winter', 2);
  for (let i = 0; i < ORNAMENT_PLACES + 3; i++) expect(types(act({ type: 'hang', slot: 0, kind: i % 6 }))).toContain('hung');
  expect(w.party.hung).toHaveLength(ORNAMENT_PLACES);
  // The three that came last took the places of the first three.
  expect(w.party.hung.slice(0, 5)).toEqual([0, 1, 2, 3, 4]);
  act({ type: 'hang', slot: 0, kind: 5 });
  expect(w.party.hung.slice(0, 5)).toEqual([0, 1, 2, 5, 4]);
  expect(act({ type: 'hang', slot: 0, kind: 77 })).toEqual([]);
  for (const slot of [0, 1] as const) {
    Object.assign(w.players[slot]!, { x: PARCELS[slot].x, z: PARCELS[slot].z + 0.9, facing: Math.PI });
    expect(findTarget(w, slot)).toEqual({ kind: 'parcel' });
    const before = Object.values(packOf(w, w.players[slot]!).decoBox).reduce((a, b) => a + b);
    const opened = act({ type: 'do', slot }).find((e) => e.type === 'parcelOpened')!;
    expect(SHOP_DECOS).toContain(opened.present);
    expect(Object.values(packOf(w, w.players[slot]!).decoBox).reduce((a, b) => a + b)).toBe(before + 1);
    expect(findTarget(w, slot)).not.toEqual({ kind: 'parcel' });
  }
});

test('presents: a hat the first year, a decoration the second, then something from the shops, once a festival', () => {
  for (const season of SEASON_IDS) {
    const { w, act } = party(season);
    const join = (): GameEvent[] => {
      if (season === 'spring') Object.assign(w.players[0]!, { x: w.party.eggs[0]!.x, z: w.party.eggs[0]!.z });
      w.clock = 20 * HOUR;
      Object.assign(w.party, { lit: true });
      const command: Command[] = { spring: [], summer: [{ type: 'rocket', slot: 0, color: 0 }], autumn: [{ type: 'eatSoup', slot: 0 }], winter: [{ type: 'hang', slot: 0, kind: 0 }] }[season] as Command[];
      return [...act(...command), ...act(...command)].filter((e) => e.type === 'gift' || e.type === 'giftPiece');
    };
    const { hat, piece } = FESTIVALS[season];
    expect(DECORATIONS[piece].price).toBe(0);
    expect(join()).toEqual([{ type: 'gift', hat }]);
    const nextYear = () => {
      until(w, MORNING);
      w.calendar = partyDay(season) + 4 * SEASON_DAYS * 2 - 1;
      until(w, MORNING);
    };
    nextYear();
    expect(join()).toEqual([{ type: 'giftPiece', kind: piece }]);
    expect(mine(w).decoBox[piece]).toBe(1);
    nextYear();
    const third = join();
    expect(third).toHaveLength(1);
    expect(SHOP_DECOS).toContain((third[0] as { kind: string }).kind);
  }
});

test('on ordinary days nothing of a festival can be used', () => {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  w.clock = 20 * HOUR;
  mine(w).basket.carrot.normal = 1;
  Object.assign(w.players[0]!, { x: STAGE.x, z: STAGE.z + 1.6, facing: Math.PI });
  expect(findTarget(w, 0)?.kind).not.toBe('stage');
  expect(step(w, [{ type: 'rocket', slot: 0, color: 0 }, { type: 'soup', slot: 0, crop: 'carrot' }, { type: 'eatSoup', slot: 0 }, { type: 'hang', slot: 0, kind: 0 }])).toEqual([]);
  expect(mine(w).basket.carrot.normal).toBe(1);
});

test('a festival is saved; villages from before it, or with odd values, join in on the same day', () => {
  const { w, act } = party('winter');
  act({ type: 'hang', slot: 0, kind: 2 });
  const back = readSave(file(w)).world;
  expect(back.party).toEqual(w.party);
  expect(back.partied.winter).toBe(1);
  expect(back.gifts).toContain(FESTIVALS.winter.hat);
  for (const odd of [undefined, 7, { eggs: 'x' }, { ...w.party, hung: [99] }]) {
    const old = JSON.parse(JSON.stringify({ ...w, calendar: partyDay('spring') }));
    old.party = odd;
    delete old.partied;
    const opened = readSave(file(old)).world;
    expect(opened.partied).toEqual({ spring: 0, summer: 0, autumn: 0, winter: 0 });
    expect(types(step(opened, []))).toContain('party');
    expect(opened.party.eggs).toHaveLength(EGGS);
  }
  expect(DAY).toBeGreaterThan(MORNING);
});
