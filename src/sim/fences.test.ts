import { expect, test } from 'vitest';
import { FENCE_PRICE } from '../data/animals';
import { HOUSES, PLACES, SPOTS, tileCenter } from '../data/layout';
import { canFence } from './fences';
import { findTarget } from './targeting';
import { step } from './step';
import { mine, testAvatar } from './testing';
import { createWorld, FIELD_IDEAS, fieldFor } from './world';

/** Open grass, away from everything. */
const LAWN = { x: -2, z: 20 };

function village() {
  const w = createWorld(1);
  w.villagers = [];
  w.arrival = 'done';
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  Object.assign(w.players[0]!, LAWN, { facing: 0, held: 'fence' });
  mine(w).fencePieces = 5;
  w.players[0]!.held = 'fence';
  return w;
}

test('fences are for grass: not on paths, the largest field, doors or things to use', () => {
  const w = village();
  expect(canFence(w, LAWN.x, LAWN.z)).toBe(true);
  for (const { x, z } of SPOTS) expect(canFence(w, Math.round(x), Math.round(z)), `path ${x},${z}`).toBe(false);
  for (const tile of fieldFor(FIELD_IDEAS)) {
    const { x, z } = tileCenter(tile);
    expect(canFence(w, Math.round(x), Math.round(z))).toBe(false);
  }
  for (const h of HOUSES) expect(canFence(w, Math.round(h.x), Math.round(h.z + h.d / 2 + 0.6)), h.id).toBe(false);
  for (const [name, { x, z }] of Object.entries(PLACES)) expect(canFence(w, Math.round(x), Math.round(z)), name).toBe(false);
  expect(canFence(w, 100, 0)).toBe(false);
});

test('do places the piece in front, do again gives it back', () => {
  const w = village();
  expect(findTarget(w, 0)).toEqual({ kind: 'fence', gx: -2, gz: 21, action: 'place' });
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'fencePlaced', slot: 0, gx: -2, gz: 21 });
  expect([mine(w).fencePieces, w.fences]).toEqual([4, [{ gx: -2, gz: 21, by: 'a' }]]);
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'fencePicked', slot: 0, gx: -2, gz: 21 });
  expect([mine(w).fencePieces, w.fences]).toEqual([5, []]);
});

test('hands can still hold fences when all pieces stand, so they can be picked up', () => {
  const w = village();
  mine(w).fencePieces = 1;
  step(w, [{ type: 'do', slot: 0 }]);
  expect(mine(w).fencePieces).toBe(0);
  expect(w.players[0]!.held).toBe('fence');
  step(w, [{ type: 'do', slot: 0 }]);
  expect(mine(w).fencePieces).toBe(1);
});

test('with something else in hand a fence is left alone', () => {
  const w = village();
  step(w, [{ type: 'do', slot: 0 }]);
  w.players[0]!.held = 'carrot';
  expect(findTarget(w, 0)).toBeNull();
});

test('walking with do held builds a line and hops over it', () => {
  const w = village();
  Object.assign(w.players[0]!, { x: -6, z: 20, facing: Math.PI / 2 });
  let hopped = false;
  step(w, [{ type: 'do', slot: 0 }]);
  for (let i = 0; i < 20; i++) {
    step(w, [{ type: 'move', slot: 0, x: 1, z: 0 }, { type: 'layFence', slot: 0 }]);
    hopped ||= w.players[0]!.hopTicks > 0;
  }
  expect(w.fences.map((f) => f.gx)).toEqual([-5, -4, -3, -2, -1]);
  expect(w.fences.every((f) => f.gz === 20)).toBe(true);
  expect(hopped).toBe(true);
});

test('picking one up while moving does not put it straight back', () => {
  const w = village();
  step(w, [{ type: 'do', slot: 0 }]);
  step(w, [{ type: 'do', slot: 0 }]);
  step(w, [{ type: 'layFence', slot: 0 }]);
  expect(w.fences).toEqual([]);
});

test('pieces cost coins, can be given back, and need the store to be open', () => {
  const w = village();
  mine(w).coins = FENCE_PRICE;
  expect(step(w, [{ type: 'buy', slot: 0, item: 'fence' }])).toContainEqual({ type: 'bought', slot: 0, item: 'fence' });
  expect([mine(w).coins, mine(w).fencePieces]).toEqual([0, 6]);
  step(w, [{ type: 'sellBack', slot: 0, item: 'fence' }]);
  expect([mine(w).coins, mine(w).fencePieces]).toEqual([FENCE_PRICE, 5]);
  w.arrival = 'pending';
  expect(step(w, [{ type: 'buy', slot: 0, item: 'fence' }])).toEqual([]);
});
