import { COUNTERS } from '../data/interiors';
import { expect, test } from 'vitest';
import { PLACES, tileCenter } from '../data/layout';
import { heldChoices } from './players';
import { step } from './step';
import { findTarget } from './targeting';
import { mine, payFor, testAvatar } from './testing';
import type { Slot, World } from './types';
import { createWorld } from './world';

function village(players: 1 | 2 = 1): World {
  const w = createWorld(1);
  w.villagers = [];
  // Summer: carrots are ordinary.
  w.calendar = 5;
  for (let slot = 0; slot < players; slot++)
    step(w, [{ type: 'join', slot: slot as Slot, avatar: testAvatar(`a${slot}`) }]);
  return w;
}
function standOn(w: World, slot: Slot, tile: number) {
  Object.assign(w.players.find((p) => p.slot === slot)!, tileCenter(w.tiles[tile]!));
}
const ripeCarrot = () => ({ id: 'carrot' as const, growth: 6000, wetGrowth: 0 });
const at = (w: World, gx: number, gz: number) => w.tiles.findIndex((t) => t.gx === gx && t.gz === gz);

test('walking diagonally is not faster', () => {
  const distance = (x: number, z: number) => {
    const w = village();
    const p = w.players[0]!;
    const from = { x: p.x, z: p.z };
    for (let i = 0; i < 10; i++) step(w, [{ type: 'move', slot: 0, x, z }]);
    return Math.hypot(p.x - from.x, p.z - from.z);
  };
  expect(distance(0, 1)).toBeCloseTo(2, 5);
  expect(distance(1, 1)).toBeCloseTo(2, 5);
  expect(distance(0, 0.5)).toBeCloseTo(1, 5);
});

test('a player who sends no move stands still', () => {
  const w = village();
  step(w, [{ type: 'move', slot: 0, x: 1, z: 0 }]);
  expect(w.players[0]!.moving).toBe(true);
  step(w, []);
  expect(w.players[0]!.moving).toBe(false);
});

test('Do plants, waters and harvests in turn', () => {
  const w = village();
  standOn(w, 0, 5);
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'planted', slot: 0, tiles: [5] });
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'watered', slot: 0, tiles: [5] });
  w.tiles[5]!.crop = ripeCarrot();
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'harvested', slot: 0, tile: 5, crop: 'carrot', golden: false, extra: false });
});

test('both players pressing Do on one ripe crop harvests it once', () => {
  const w = village(2);
  w.tiles[5]!.crop = ripeCarrot();
  standOn(w, 0, 5);
  standOn(w, 1, 5);
  const events = step(w, [{ type: 'do', slot: 0 }, { type: 'do', slot: 1 }]);
  expect(events.filter((e) => e.type === 'harvested')).toHaveLength(1);
  expect(events).toContainEqual({ type: 'planted', slot: 1, tiles: [5] });
  expect(mine(w).basket.carrot.normal).toBe(1);
});

test('the big can waters three in a row, two at the edge', () => {
  const w = village();
  w.ideas = ['bigCan'];
  for (const t of w.tiles) t.crop = { id: 'carrot', growth: 0, wetGrowth: 0 };
  standOn(w, 0, at(w, 1, 1));
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'watered', slot: 0, tiles: [at(w, 0, 1), at(w, 1, 1), at(w, 2, 1)] });
  standOn(w, 0, at(w, 3, 2));
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'watered', slot: 0, tiles: [at(w, 2, 2), at(w, 3, 2)] });
});

test('the seed bag plants while seeds last, then the hand returns to carrots', () => {
  const w = village();
  w.ideas = ['seedBag'];
  mine(w).seeds.sunflower = 2;
  w.players[0]!.held = 'sunflower';
  standOn(w, 0, at(w, 1, 1));
  step(w, [{ type: 'do', slot: 0 }]);
  expect(w.tiles.filter((t) => t.crop?.id === 'sunflower')).toHaveLength(2);
  expect(w.tiles[at(w, 1, 1)]!.crop?.id).toBe('sunflower');
  expect(w.players[0]!.held).toBe('carrot');
});

test('when one child uses the last seed, the other one falls back to carrots too', () => {
  const w = village(2);
  mine(w).seeds.sunflower = 1;
  for (const p of w.players) p.held = 'sunflower';
  standOn(w, 0, 0);
  step(w, [{ type: 'do', slot: 0 }]);
  expect(w.players.map((p) => p.held)).toEqual(['carrot', 'carrot']);
});

test('a sprinkler can be placed and picked up again', () => {
  const w = village();
  mine(w).sprinklers = 1;
  w.players[0]!.held = 'sprinkler';
  standOn(w, 0, 5);
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'sprinklerPlaced', slot: 0, tile: 5 });
  expect(mine(w).sprinklers).toBe(0);
  for (const t of w.tiles) if (!t.sprinkler) t.crop = { id: 'carrot', growth: 0, wetGrowth: 0 }, (t.wetTicks = 100);
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'sprinklerPicked', slot: 0, tile: 5 });
  expect(mine(w).sprinklers).toBe(1);
});

test('other field work comes before picking up a sprinkler', () => {
  const w = village();
  w.tiles[5]!.sprinkler = true;
  w.tiles[6]!.crop = ripeCarrot();
  standOn(w, 0, 5);
  w.players[0]!.facing = Math.PI / 2;
  expect(findTarget(w, 0)).toMatchObject({ kind: 'tile', action: 'harvest' });
});

test('cycling goes through carrots and whatever is in stock', () => {
  const w = village();
  mine(w).seeds.pumpkin = 1;
  mine(w).seeds.tomato = 1;
  mine(w).seeds.watermelon = 1;
  mine(w).sprinklers = 1;
  expect(heldChoices(w, mine(w))).toEqual(['carrot', 'tomato', 'pumpkin', 'watermelon', 'sprinkler']);
  step(w, [{ type: 'cycle', slot: 0, dir: -1 }]);
  expect(w.players[0]!.held).toBe('sprinkler');
  step(w, [{ type: 'cycle', slot: 0, dir: 1 }]);
  expect(w.players[0]!.held).toBe('carrot');
});

test('crate, shop, tree and wardrobe open menus, open ground gets a wave', () => {
  const w = village();
  const p = w.players[0]!;
  const doAt = (place: { x: number; z: number }) => {
    Object.assign(p, { x: place.x, z: place.z + 1.3, facing: Math.PI });
    return step(w, [{ type: 'do', slot: 0 }]);
  };
  mine(w).basket.carrot.normal = 2;
  expect(doAt(PLACES.crate)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'sell' });
  expect(mine(w).basket.carrot.normal, 'nothing is sold without choosing').toBe(2);
  expect(step(w, [{ type: 'sell', slot: 0, crop: 'carrot' }])).toContainEqual({ type: 'sold', slot: 0, coins: 5 });
  expect(step(w, [{ type: 'sell', slot: 0, crop: 'all' }])).toContainEqual({ type: 'sold', slot: 0, coins: 5 });
  expect(step(w, [{ type: 'sell', slot: 0, crop: 'all' }])).toEqual([]);
  expect(doAt(PLACES.crate)).toContainEqual({ type: 'waved', slot: 0 });
  expect(doAt(COUNTERS.shop)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'shop' });
  expect(doAt(PLACES.ideaTree)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'ideas' });
  expect(doAt(PLACES.wardrobe)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'wardrobe' });
  expect(doAt({ x: 0, z: 13 })).toContainEqual({ type: 'waved', slot: 0 });
});

test('big things can be used from a comfortable distance and along their whole front', () => {
  const w = village();
  const p = w.players[0]!;
  Object.assign(p, { x: PLACES.ideaTree.x, z: PLACES.ideaTree.z + 2.3, facing: Math.PI });
  expect(findTarget(w, 0)).toEqual({ kind: 'ideaTree' });
  for (const side of [-1.5, 1.5]) {
    Object.assign(p, { x: COUNTERS.shop.x + side, z: COUNTERS.shop.z + 0.9, facing: Math.PI });
    expect(findTarget(w, 0)).toEqual({ kind: 'shop' });
  }
});

test('selling strawberries does not undo the way to pumpkins', () => {
  const w = village();
  w.ideas = ['sunflower', 'strawberry'];
  w.deeds.harvestStrawberry = 5;
  mine(w).basket.strawberry.normal = 5;
  mine(w).coins = 100;
  step(w, [{ type: 'sell', slot: 0, crop: 'all' }]);
  expect(payFor(w, 'pumpkin')).toContainEqual({ type: 'ideaBought', slot: 0, id: 'pumpkin' });
});

test('leaving removes the player but keeps the character', () => {
  const w = village(2);
  step(w, [{ type: 'leave', slot: 0 }]);
  expect(w.players.map((p) => p.slot)).toEqual([1]);
  expect(w.avatars).toHaveLength(2);
});

test('a village remembers at most four characters, and one cannot be used twice', () => {
  const w = village();
  for (const id of ['b', 'c', 'd', 'e']) step(w, [{ type: 'saveAvatar', slot: 0, avatar: testAvatar(id) }]);
  expect(w.avatars.map((a) => a.id)).toEqual(['a0', 'b', 'c', 'd']);
  step(w, [{ type: 'join', slot: 1, avatar: testAvatar('z') }]);
  step(w, [{ type: 'join', slot: 1, avatar: testAvatar('a0') }]);
  expect(w.players).toHaveLength(1);
  step(w, [{ type: 'join', slot: 1, avatar: testAvatar('b') }]);
  expect(w.players).toHaveLength(2);
});

test('saving a character changes its look', () => {
  const w = village();
  step(w, [{ type: 'saveAvatar', slot: 0, avatar: { ...testAvatar('a0'), hair: 3 } }]);
  expect(w.avatars).toMatchObject([{ id: 'a0', hair: 3 }]);
});

test('commands for an empty slot are ignored', () => {
  const w = village();
  mine(w).coins = 100;
  w.ideas = ['sunflower'];
  const events = step(w, [
    { type: 'do', slot: 1 }, { type: 'hop', slot: 1 }, { type: 'move', slot: 1, x: 1, z: 0 },
    { type: 'buy', slot: 1, item: 'sunflower' }, { type: 'leave', slot: 1 }, { type: 'cycle', slot: 1, dir: 1 },
  ]);
  expect(events).toEqual([]);
  expect(mine(w).coins).toBe(100);
});
