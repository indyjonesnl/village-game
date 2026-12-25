import { expect, test } from 'vitest';
import { BOUND, PLACES } from '../data/layout';
import { isFree } from './movement';
import { step } from './step';
import { mine, testAvatar } from './testing';
import { DAY } from './time';
import { hintFor, moveVillagers, welcome } from './villagers';
import { createWorld } from './world';

test('hints follow their order of importance', () => {
  const w = createWorld(1);
  expect(hintFor(w, mine(w))).toBe('plant');
  mine(w).basket.carrot.normal = 1;
  expect(hintFor(w, mine(w))).toBe('sell');
  w.tiles[0]!.crop = { id: 'carrot', growth: 0, wetGrowth: 0 };
  expect(hintFor(w, mine(w))).toBe('water');
  w.tiles[1]!.crop = { id: 'carrot', growth: 6000, wetGrowth: 0 };
  expect(hintFor(w, mine(w))).toBe('harvest');
  w.deeds.harvest = 3;
  expect(hintFor(w, mine(w))).toBe('ideas');
});

test('with everything planted and watered the hint is to enjoy', () => {
  const w = createWorld(1);
  for (const t of w.tiles) Object.assign(t, { crop: { id: 'carrot', growth: 0, wetGrowth: 0 }, wetTicks: 10 });
  expect(hintFor(w, mine(w))).toBe('enjoy');
});

test('a full idea that is too expensive gives no hint', () => {
  const w = createWorld(1);
  w.deeds.water = 15;
  expect(hintFor(w, mine(w))).toBe('plant');
});

test('villagers stroll without ever entering an obstacle', () => {
  const w = createWorld(5);
  const seen = new Map(w.villagers.map((v) => [v.id, new Set<number>()]));
  for (let i = 0; i < 5 * DAY; i++) {
    moveVillagers(w);
    for (const v of w.villagers) {
      if (!isFree(v.x, v.z, 0.35)) throw new Error(`${v.id} is inside something at ${v.x},${v.z}`);
      seen.get(v.id)!.add(v.spot);
    }
  }
  for (const spots of seen.values()) expect(spots.size).toBeGreaterThan(5);
});

test('greeting a villager gives the current hint', () => {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  const v = w.villagers[0]!;
  Object.assign(w.players[0]!, { x: v.x, z: v.z + 1, facing: Math.PI });
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'greeted', slot: 0, villager: v.id, hint: 'plant' });
});

test('a villager stops and looks at a child who comes close', () => {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  const v = w.villagers[0]!;
  Object.assign(w.players[0]!, { x: v.x + 1.5, z: v.z });
  for (let i = 0; i < 400; i++) moveVillagers(w);
  expect(v.x).toBeCloseTo(6);
  expect(v.facing).toBeCloseTo(Math.PI / 2);
  expect(PLACES.shop.x).toBe(6);
});

test('at every welcome all guests stand inside the village, clear of everything and of each other', () => {
  const world = createWorld(1);
  for (const id of ['newcomer', 'baker', 'curator', 'florist', 'teacher', 'smith'] as const) {
    welcome(world, id);
    for (const v of world.villagers) {
      expect(Math.max(Math.abs(v.x), Math.abs(v.z)), `${v.id} for ${id}`).toBeLessThan(BOUND);
      if (v.id !== id) expect(isFree(v.x, v.z, 0.3), `${v.id} for ${id}`).toBe(true);
      expect(world.villagers.every((o) => o === v || Math.hypot(o.x - v.x, o.z - v.z) > 0.9)).toBe(true);
    }
  }
});
