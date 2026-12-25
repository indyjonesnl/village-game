import { expect, test } from 'vitest';
import { PLACES, tileCenter } from '../data/layout';
import { type GameEvent, step } from './step';
import { mine, testAvatar } from './testing';
import { DAY, HOUR, MORNING } from './time';
import type { Slot, World } from './types';
import { createWorld } from './world';

function village(players: 1 | 2): World {
  const w = createWorld(1);
  for (let slot = 0; slot < players; slot++)
    step(w, [{ type: 'join', slot: slot as Slot, avatar: testAvatar(`a${slot}`) }]);
  w.villagers = [];
  return w;
}
function goToBed(w: World, slot: Slot): GameEvent[] {
  Object.assign(w.players[slot]!, { x: PLACES.bed.x, z: PLACES.bed.z + 1.5, facing: Math.PI });
  return step(w, [{ type: 'do', slot }]);
}
function placeSprinkler(w: World): GameEvent[] {
  mine(w).sprinklers = 1;
  w.players[0]!.held = 'sprinkler';
  Object.assign(w.players[0]!, tileCenter(w.tiles[5]!));
  return step(w, [{ type: 'do', slot: 0 }]);
}

test('sleeping alone skips to the next morning', () => {
  const w = village(1);
  const events = goToBed(w, 0);
  expect(events.filter((e) => e.type === 'morning')).toHaveLength(1);
  expect([w.day, w.clock]).toEqual([2, MORNING]);
  expect(w.players[0]!.inBed).toBe(false);
});

test('with two players time only skips when both are in bed', () => {
  const w = village(2);
  const clock = w.clock;
  goToBed(w, 0);
  expect(w.clock).toBe(clock + 1);
  expect(w.players[0]!.inBed).toBe(true);
  goToBed(w, 1);
  expect([w.day, w.clock]).toEqual([2, MORNING]);
  expect(w.players.map((p) => p.inBed)).toEqual([false, false]);
});

test('walking leaves the bed', () => {
  const w = village(2);
  goToBed(w, 0);
  step(w, [{ type: 'move', slot: 0, x: 0, z: 1 }]);
  expect(w.players[0]!.inBed).toBe(false);
});

test('crops grow and soil dries during sleep', () => {
  const w = village(1);
  w.clock = 20 * HOUR;
  w.tiles[0] = { ...w.tiles[0]!, crop: { id: 'pumpkin', growth: 0, wetGrowth: 0 }, wetTicks: 12 * HOUR };
  goToBed(w, 0);
  expect(w.tiles[0]!.wetTicks).toBe(2 * HOUR);
  expect(w.tiles[0]!.crop!.growth).toBe(2 * 10 * HOUR);
});

test.each(['asleep', 'awake'])('the newcomer arrives once, the morning after the first sprinkler (%s)', (how) => {
  const w = village(1);
  expect(placeSprinkler(w)).toContainEqual({ type: 'gift', hat: 'sprinklerCap' });
  expect([w.arrival, w.villagers.length]).toEqual(['pending', 0]);
  const events: GameEvent[] = [];
  if (how === 'asleep') events.push(...goToBed(w, 0));
  else for (let i = 0; i < DAY; i++) events.push(...step(w, []));
  expect(events.filter((e) => e.type === 'villagerArrived')).toEqual([{ type: 'villagerArrived', id: 'newcomer' }]);
  expect(events).toContainEqual({ type: 'gift', hat: 'partyHat' });
  expect(w.villagers.map((v) => v.id)).toEqual(['newcomer']);
  for (let i = 0; i < DAY; i++) step(w, []);
  expect(w.villagers).toHaveLength(1);
});

test('everybody gathers at the new house for ten seconds', () => {
  const w = village(1);
  w.villagers = createWorld(1).villagers;
  placeSprinkler(w);
  goToBed(w, 0);
  const away = () => w.villagers.map((v) => Math.hypot(v.x - PLACES.emptyHouse.x, v.z - PLACES.emptyHouse.z));
  expect(w.villagers).toHaveLength(4);
  for (let i = 0; i < 190; i++) step(w, []);
  expect(Math.max(...away())).toBeLessThan(3);
  for (let i = 0; i < 2000; i++) step(w, []);
  expect(Math.max(...away())).toBeGreaterThan(3);
});

test('placing the sprinkler a second time gives no second gift', () => {
  const w = village(1);
  placeSprinkler(w);
  w.tiles[5]!.sprinkler = false;
  expect(placeSprinkler(w).some((e) => e.type === 'gift')).toBe(false);
  expect(w.gifts).toEqual(['sprinklerCap']);
});

test('the first golden harvest gives a crown, later ones do not', () => {
  const w = village(1);
  const golden = () => {
    w.tiles[5]!.crop = { id: 'carrot', growth: 6000, wetGrowth: 6000 };
    w.goldenSeen = false;
    Object.assign(w.players[0]!, tileCenter(w.tiles[5]!));
    return step(w, [{ type: 'do', slot: 0 }]);
  };
  expect(golden()).toContainEqual({ type: 'gift', hat: 'goldenCrown' });
  expect(golden().some((e) => e.type === 'gift')).toBe(false);
});
