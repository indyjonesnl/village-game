import { expect, test } from 'vitest';
import { PLACES, tileCenter } from '../data/layout';
import { readSave } from '../save/format';
import oldVillage from '../save/village-v1.json';
import { ideaById } from './ideas';
import { moveStock, packOf, stockList } from './packs';
import { step } from './step';
import { testAvatar } from './testing';
import type { Slot, World } from './types';
import { createWorld } from './world';

function village(): World {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
  w.villagers = [];
  return w;
}
const pack = (w: World, slot: Slot) => packOf(w, w.players.find((q) => q.slot === slot)!);
function doAtTile(w: World, slot: Slot, index: number) {
  Object.assign(w.players[slot]!, tileCenter(w.tiles[index]!));
  return step(w, [{ type: 'do', slot }]);
}

test('each child pays from their own purse', () => {
  const w = village();
  w.ideas.push('sunflower');
  pack(w, 0).coins = 100;
  pack(w, 1).coins = 100;
  step(w, [{ type: 'buy', slot: 0, item: 'sunflower' }]);
  expect(pack(w, 0).seeds.sunflower).toBe(1);
  expect(pack(w, 0).coins).toBeLessThan(100);
  expect(pack(w, 1).seeds.sunflower).toBe(0);
  expect(pack(w, 1).coins).toBe(100);
});

test('a crop goes to whoever planted it, and the helper gets two coins', () => {
  const w = village();
  w.players[0]!.held = 'carrot';
  doAtTile(w, 0, 5);
  const crop = w.tiles[5]!.crop!;
  expect(crop.by).toBe('a');
  Object.assign(crop, { growth: 1e6 });
  const [mine, helper] = [pack(w, 0).coins, pack(w, 1).coins];
  doAtTile(w, 1, 5);
  const { normal, golden } = pack(w, 0).basket.carrot;
  expect(normal + golden).toBeGreaterThan(0);
  expect(pack(w, 1).basket.carrot).toEqual({ normal: 0, golden: 0 });
  expect([pack(w, 0).coins, pack(w, 1).coins]).toEqual([mine, helper + 2]);
});

test('a crop from before the backpacks goes to whoever picks it', () => {
  const w = village();
  w.tiles[5]!.crop = { id: 'carrot', growth: 1e6, wetGrowth: 0 };
  const { coins } = pack(w, 1);
  doAtTile(w, 1, 5);
  expect(pack(w, 1).basket.carrot.normal).toBeGreaterThan(0);
  expect(pack(w, 1).coins).toBe(coins);
});

test('moving things never makes or loses any', () => {
  const w = village();
  w.chest.coins = 30;
  w.chest.basket.carrot.golden = 2;
  const mine = pack(w, 0);
  const { coins } = mine;
  expect(moveStock(w.chest, mine, 'coins', 50)).toBe(30);
  expect([w.chest.coins, mine.coins]).toEqual([0, coins + 30]);
  moveStock(w.chest, mine, 'basket.carrot', 1);
  expect([w.chest.basket.carrot.golden, mine.basket.carrot.golden]).toEqual([1, 1]);
  expect(stockList(w.chest)).toEqual([{ key: 'basket.carrot', count: 1 }]);
});

test('the chest can be used from beside it, and not from far away', () => {
  const w = village();
  w.chest.coins = 30;
  const { coins } = pack(w, 0);
  const take = { type: 'transfer', slot: 0, from: 'chest', to: 'me', key: 'coins', amount: 10 } as const;
  Object.assign(w.players[0]!, { x: PLACES.crate.x, z: PLACES.crate.z + 1.2 });
  step(w, [take]);
  expect(pack(w, 0).coins).toBe(coins);
  Object.assign(w.players[0]!, { x: PLACES.chest.x, z: PLACES.chest.z + 1.2 });
  step(w, [take]);
  expect([w.chest.coins, pack(w, 0).coins]).toEqual([20, coins + 10]);
});

test('both children fill the piggy bank of an idea', () => {
  const w = village();
  const idea = ideaById('strawberry');
  w.ideas = ['sunflower'];
  w.deeds[idea.deed] = idea.count;
  pack(w, 0).coins = Math.floor(idea.coins / 2);
  pack(w, 1).coins = idea.coins;
  for (let i = 0; i < 40; i++) step(w, [{ type: 'payIdea', slot: 0, id: 'strawberry' }]);
  expect(w.ideas).not.toContain('strawberry');
  expect(pack(w, 0).coins).toBe(0);
  for (let i = 0; i < 40; i++) step(w, [{ type: 'payIdea', slot: 1, id: 'strawberry' }]);
  expect(w.ideas).toContain('strawberry');
  expect(pack(w, 1).coins).toBe(Math.floor(idea.coins / 2));
});

test('two characters never share an emblem or a colour', () => {
  const w = village();
  const [a, b] = w.avatars;
  expect(a!.emblem).not.toBe(b!.emblem);
  expect(a!.color).not.toBe(b!.color);
  step(w, [{ type: 'saveAvatar', slot: 1, avatar: { ...b!, emblem: a!.emblem, color: a!.color } }]);
  expect(w.avatars[1]!.emblem).not.toBe(w.avatars[0]!.emblem);
  expect(w.avatars[1]!.color).not.toBe(w.avatars[0]!.color);
});

test('everything from an older village waits in the chest', () => {
  const { world } = readSave(structuredClone(oldVillage));
  expect(world.chest).toMatchObject({ coins: 1264, sprinklers: 2, fencePieces: 7, seeds: { pumpkin: 4 }, basket: { strawberry: { normal: 5, golden: 1 } }, decoBox: { bench: 1 } });
  expect(Object.keys(world.packs).sort()).toEqual(['a', 'b']);
  expect(world.packs.a!.coins).toBe(0);
  expect(world.tiles[0]!.crop!.by).toBeUndefined();
  expect('coins' in world).toBe(false);
});
