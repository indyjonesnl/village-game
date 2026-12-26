import { COUNTERS } from '../data/interiors';
import { expect, test } from 'vitest';
import { FLOWER_IDS, MAX_FLOWERS } from '../data/flowers';
import { PLACES } from '../data/layout';
import { readSave } from '../save/format';
import { canDecorate } from './decorations';
import { sellPrice } from './economy';
import { canFence } from './fences';
import { bouquetFlowers, canPlantFlower, flowersMorning } from './flowers';
import { giveGift } from './friends';
import { heldChoices } from './players';
import { nextRandom } from './rng';
import { type Command, step } from './step';
import { findTarget } from './targeting';
import { mine, payFor, testAvatar } from './testing';
import { MORNING } from './time';
import type { Flower, FlowerId, World } from './types';
import { createWorld } from './world';

const file = (world: World) => ({ format: 'village-game', version: 3, savedAt: 1, picture: '', world });
function village(open = true) {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  if (open) {
    w.ideas.push('sunflower', 'strawberry', 'flowerShop');
    toMorning(w);
  }
  mine(w).coins = 1000;
  return { w, p: w.players[0]! };
}
const toMorning = (w: World) => {
  w.clock = MORNING - 1;
  return step(w, []);
};
const act = (w: World) => step(w, [{ type: 'do', slot: 0 }]);
/** Open grass at the bottom of the village: cells x -4..4, z 17..21. */
const lookAt = (w: World, gx: number, gz: number) => Object.assign(w.players[0]!, { x: gx, z: gz + 1.1, facing: Math.PI });
const grown = (kind: FlowerId, gx: number, gz: number): Flower => ({ kind, gx, gz, bloom: true, wet: false, tries: 0 });
const kinds = (w: World) => w.flowers.map((f) => f.kind);

test('five cosiness hearts and 200 coins: the florist moves in and the shop opens', () => {
  const { w, p } = village(false);
  Object.assign(p, { x: PLACES.flowerShop.x, z: PLACES.flowerShop.z + 1, facing: Math.PI });
  expect(findTarget(w, 0)).toBeNull();
  w.ideas.push('sunflower', 'strawberry');
  w.deeds.cosy = 5;
  expect(payFor(w, 'flowerShop')).toContainEqual({ type: 'ideaBought', slot: 0, id: 'flowerShop' });
  expect(mine(w).coins).toBe(800);
  expect(step(w, [{ type: 'buyFlower', slot: 0, kind: 'redFlower' }])).toEqual([]);
  expect(toMorning(w)).toContainEqual({ type: 'villagerArrived', id: 'florist' });
  expect(act(w)).toContainEqual({ type: 'wentIn', slot: 0 });
  Object.assign(p, { x: COUNTERS.flowerShop.x, z: COUNTERS.flowerShop.z + 0.9 });
  expect(act(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'flowerShop' });
});

test('only the three basic colours are for sale, and they can be given back', () => {
  const { w, p } = village();
  for (const kind of FLOWER_IDS) step(w, [{ type: 'buyFlower', slot: 0, kind }]);
  expect(mine(w).coins).toBe(970);
  expect(FLOWER_IDS.filter((id) => mine(w).flowerSeeds[id])).toEqual(['redFlower', 'yellowFlower', 'blueFlower']);
  expect(p.held, 'ready to plant').toBe('blueFlower');
  step(w, [{ type: 'returnFlower', slot: 0, kind: 'blueFlower' }, { type: 'returnFlower', slot: 0, kind: 'blueFlower' }]);
  expect([mine(w).coins, mine(w).flowerSeeds.blueFlower, p.held]).toEqual([980, 0, 'carrot']);
  mine(w).flowerSeeds.orangeFlower = 1;
  expect(step(w, [{ type: 'returnFlower', slot: 0, kind: 'orangeFlower' }])).toEqual([]);
});

test('plant, water, wait for the morning, pick, and it blooms again', () => {
  const { w, p } = village();
  step(w, [{ type: 'buyFlower', slot: 0, kind: 'redFlower' }]);
  lookAt(w, 0, 19);
  expect(findTarget(w, 0)).toEqual({ kind: 'flower', gx: 0, gz: 19, action: 'plant' });
  expect(act(w)).toContainEqual({ type: 'flowerPlanted', slot: 0, kind: 'redFlower', x: 0, z: 19 });
  expect([p.held, mine(w).flowerSeeds.redFlower, w.flowers.length]).toEqual(['carrot', 0, 1]);
  expect(act(w)).toContainEqual({ type: 'flowersWatered', slot: 0, at: [{ x: 0, z: 19 }] });
  expect(findTarget(w, 0), 'nothing left to do').toBeNull();
  for (let day = 1; day <= 2; day++) {
    toMorning(w);
    expect(act(w)).toContainEqual({ type: 'flowerPicked', slot: 0, kind: 'redFlower', x: 0, z: 19 });
    expect(mine(w).picked.redFlower).toBe(day);
    expect(w.flowers[0]).toMatchObject({ bloom: false });
  }
  for (let i = 0; i < 20; i++) toMorning(w);
  expect(kinds(w), 'never withers').toEqual(['redFlower']);
});

test('the big watering can also waters the flowers around', () => {
  const { w } = village();
  w.flowers = [grown('redFlower', 0, 19), grown('redFlower', 1, 19), grown('redFlower', 3, 19)].map((f) => ({ ...f, bloom: false }));
  w.ideas.push('bigCan');
  lookAt(w, 0, 19);
  act(w);
  expect(w.flowers.map((f) => f.wet)).toEqual([true, true, false]);
});

test('the trowel moves flowers, also the colours that are not for sale', () => {
  const { w, p } = village();
  expect(heldChoices(w, mine(w))).not.toContain('trowel');
  w.flowers = [grown('orangeFlower', 0, 19)];
  expect(heldChoices(w, mine(w))).toContain('trowel');
  p.held = 'trowel';
  lookAt(w, 0, 19);
  expect(act(w)).toContainEqual({ type: 'flowerTaken', slot: 0, kind: 'orangeFlower', x: 0, z: 19 });
  expect([w.flowers, mine(w).flowerSeeds.orangeFlower, p.held]).toEqual([[], 1, 'orangeFlower']);
  lookAt(w, 2, 19);
  act(w);
  expect(w.flowers).toMatchObject([{ kind: 'orangeFlower', gx: 2, gz: 19 }]);
});

test('taking up a flower in bloom also picks it', () => {
  const { w, p } = village();
  w.flowers = [grown('rainbowFlower', 0, 18)];
  p.held = 'trowel';
  lookAt(w, 0, 18);
  act(w);
  expect([w.flowers.length, mine(w).flowerSeeds.rainbowFlower, mine(w).picked.rainbowFlower]).toEqual([0, 1, 1]);
});

test('a simple bouquet never uses the precious rainbow flowers', () => {
  const { w } = village();
  mine(w).picked.rainbowFlower = 5;
  expect(bouquetFlowers(mine(w), 'bouquet')).toBeNull();
});

test('flowers keep off paths, the field and the beach, and share their place with nothing', () => {
  const { w } = village();
  expect([[0, 19], [0, 4], [-8, -1], [-100, 3], [100, 1]].map(([x, z]) => canPlantFlower(w, x!, z!))).toEqual([true, false, false, false, false]);
  w.fences.push({ gx: 1, gz: 19 });
  w.decorations.push({ id: 1, kind: 'bush', gx: 2, gz: 19, turn: 0, color: 0 });
  w.flowers.push(grown('redFlower', 3, 19));
  expect([1, 2, 3].map((x) => canPlantFlower(w, x, 19))).toEqual([false, false, false]);
  expect([canFence(w, 3, 19), canDecorate(w, 'bench', 3, 19, 0), canDecorate(w, 'bench', 3, 21, 0)]).toEqual([false, false, true]);
});

test.each([
  ['redFlower', 'yellowFlower', 'orangeFlower'],
  ['redFlower', 'blueFlower', 'purpleFlower'],
  ['yellowFlower', 'blueFlower', 'greenFlower'],
] as FlowerId[][])('%s beside %s makes %s, by the third morning at the latest', (a, b, mixed) => {
  for (let seed = 1; seed <= 30; seed++) {
    const { w } = village();
    w.rng = seed;
    w.flowers = [grown(a!, 0, 19), grown(b!, 1, 19)];
    for (let i = 0; i < 3; i++) flowersMorning(w);
    expect(kinds(w)).toEqual([a, b, mixed]);
    const { gx, gz } = w.flowers[2]!;
    expect(Math.min(...[0, 1].map((x) => Math.max(Math.abs(gx - x), Math.abs(gz - 19))))).toBe(1);
    for (let i = 0; i < 10; i++) flowersMorning(w);
    expect(w.flowers.length, 'a garden does not fill itself').toBe(3);
  }
});

test('watering helps, distance and equal colours do not mix', () => {
  const firstMorning = (wet: boolean) => {
    let mixed = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { w } = village();
      w.rng = seed * 7919;
      w.flowers = [grown('redFlower', 0, 19), grown('blueFlower', 1, 20)].map((f) => ({ ...f, wet }));
      flowersMorning(w);
      mixed += w.flowers.length - 2;
    }
    return mixed / 200;
  };
  expect(firstMorning(false)).toBeGreaterThan(0.2);
  expect(firstMorning(true)).toBeGreaterThan(firstMorning(false) + 0.2);
  const { w } = village();
  w.flowers = [grown('redFlower', -4, 19), grown('redFlower', -3, 19), grown('blueFlower', 0, 19), grown('orangeFlower', 1, 19)];
  for (let i = 0; i < 10; i++) flowersMorning(w);
  expect(w.flowers).toHaveLength(4);
});

test('orange, purple and green around one free place make a rainbow flower', () => {
  const { w } = village();
  w.flowers = [grown('orangeFlower', 0, 19), grown('purpleFlower', 2, 19), grown('greenFlower', 1, 20)];
  for (let i = 0; i < 3; i++) flowersMorning(w);
  expect(kinds(w).filter((kind) => kind === 'rainbowFlower')).toHaveLength(1);
  const rainbow = w.flowers.at(-1)!;
  for (const f of w.flowers.slice(0, 3)) expect(Math.max(Math.abs(f.gx - rainbow.gx), Math.abs(f.gz - rainbow.gz))).toBe(1);
});

test('mixing never plants on taken ground or beyond the limit', () => {
  const { w } = village();
  w.flowers = [grown('redFlower', 0, 19), grown('blueFlower', 1, 19)];
  for (let x = -1; x <= 2; x++) for (let z = 18; z <= 20; z++) if (z !== 19 || x < 0 || x > 1) w.fences.push({ gx: x, gz: z });
  for (let i = 0; i < 5; i++) flowersMorning(w);
  expect(w.flowers).toHaveLength(2);
  w.fences = [];
  while (w.flowers.length < MAX_FLOWERS) w.flowers.push(grown('redFlower', 1000 + w.flowers.length * 3, 0));
  for (let i = 0; i < 5; i++) flowersMorning(w);
  expect(w.flowers).toHaveLength(MAX_FLOWERS);
});

test('bouquets use the plainest flowers first; three colours make a finer one', () => {
  const { w } = village();
  Object.assign(mine(w).picked, { redFlower: 2, yellowFlower: 1, purpleFlower: 1, rainbowFlower: 1 });
  step(w, [{ type: 'tieBouquet', slot: 0, id: 'fineBouquet' }]);
  expect(mine(w).picked).toMatchObject({ redFlower: 1, yellowFlower: 0, purpleFlower: 0, rainbowFlower: 1 });
  expect(mine(w).basket.fineBouquet.normal).toBe(1);
  expect(step(w, [{ type: 'tieBouquet', slot: 0, id: 'bouquet' }])).toEqual([]);
  mine(w).picked.redFlower = 3;
  expect(step(w, [{ type: 'tieBouquet', slot: 0, id: 'bouquet' }])).toEqual([{ type: 'bouquetTied', slot: 0, id: 'bouquet' }]);
  expect([mine(w).picked.redFlower, mine(w).basket.bouquet.normal, sellPrice('bouquet'), sellPrice('fineBouquet')]).toEqual([0, 1, 30, 60]);
});

test('loose flowers are sold at the flower shop only', () => {
  const { w } = village();
  Object.assign(mine(w).picked, { redFlower: 2, greenFlower: 1, rainbowFlower: 1 });
  step(w, [{ type: 'sell', slot: 0, crop: 'all' }]);
  expect(mine(w).coins).toBe(1000);
  expect(step(w, [{ type: 'sellFlowers', slot: 0, kind: 'redFlower' }])).toEqual([{ type: 'sold', slot: 0, coins: 4 }]);
  expect(step(w, [{ type: 'sellFlowers', slot: 0, kind: 'all' }])).toEqual([{ type: 'sold', slot: 0, coins: 37 }]);
  expect(step(w, [{ type: 'sellFlowers', slot: 0, kind: 'all' }])).toEqual([]);
});

test('everybody loves a bouquet', () => {
  const { w } = village();
  mine(w).basket.bouquet.normal = 1;
  mine(w).basket.egg.normal = 1;
  expect(giveGift(w, mine(w), 'shopkeeper', 'bouquet')).toBeGreaterThan(giveGift(w, mine(w), 'child', 'egg'));
  mine(w).basket.bouquet.normal = 1;
  expect(step(w, [{ type: 'giveGift', slot: 0, villager: 'gardener', item: 'bouquet' }])).toContainEqual({ type: 'gifted', slot: 0, villager: 'gardener', favourite: true });
});

test('a befriended florist waters every flower in the morning', () => {
  const { w } = village();
  w.flowers = [grown('redFlower', 0, 19), grown('redFlower', 3, 19)];
  w.friends.florist.points = 16;
  const events = toMorning(w);
  expect(w.flowers.every((f) => f.wet && f.bloom)).toBe(true);
  expect(events.find((e) => e.type === 'friendsHelped')).toMatchObject({ helps: ['redFlower'] });
});

test('older villages open without flowers; flowers are kept, lost ground returns them, nonsense is refused', () => {
  const old = JSON.parse(JSON.stringify(createWorld(1)));
  for (const key of ['flowers', 'school']) delete old[key];
  for (const key of ['flowerSeeds', 'picked']) delete old.chest[key];
  for (const id of ['bouquet', 'fineBouquet']) delete old.chest.basket[id];
  for (const id of ['florist', 'teacher']) delete old.friends[id];
  expect(readSave(file(old)).world).toEqual(createWorld(1));
  const { w } = village();
  w.flowers = [grown('greenFlower', 0, 19), grown('redFlower', 0, 4)];
  mine(w).picked.blueFlower = 2;
  const { world } = readSave(file(w));
  expect([world.flowers, mine(world).flowerSeeds.redFlower, world.packs.a!.picked.blueFlower]).toEqual([[w.flowers[0]], 1, 2]);
  expect(mine(world).picked.redFlower, 'a bloom that had to move is kept').toBe(w.flowers[1]!.bloom ? 1 : 0);
  for (const spoil of [
    (bad: any) => (bad.flowers[0].kind = 'weed'),
    (bad: any) => (bad.flowers[0].gx = 0.5),
    (bad: any) => bad.flowers.push({ ...bad.flowers[0] }),
    (bad: any) => (bad.packs.a.picked.redFlower = -1),
  ]) {
    const bad = JSON.parse(JSON.stringify(w));
    spoil(bad);
    expect(() => readSave(file(bad))).toThrow();
  }
});

test('a wild child among the flowers loses nothing', { timeout: 60_000 }, () => {
  const { w, p } = village();
  const dice = createWorld(5);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(nextRandom(dice) * list.length)]!;
  let heading = 0;
  for (let i = 0; i < 30_000; i++) {
    const roll = nextRandom(dice);
    if (i % 400 === 0) Object.assign(p, { x: nextRandom(dice) * 8 - 4, z: 17 + nextRandom(dice) * 4 });
    if (roll < 0.05) heading = nextRandom(dice) * 7;
    const commands: Command[] =
      roll < 0.5 ? [{ type: 'move', slot: 0, x: Math.sin(heading), z: Math.cos(heading) }]
      : roll < 0.8 ? [{ type: 'do', slot: 0 }]
      : roll < 0.85 ? [{ type: 'cycle', slot: 0, dir: 1 }]
      : roll < 0.9 ? [{ type: 'buyFlower', slot: 0, kind: pick(FLOWER_IDS) }]
      : roll < 0.92 ? [{ type: 'returnFlower', slot: 0, kind: pick(FLOWER_IDS) }]
      : roll < 0.95 ? [{ type: 'tieBouquet', slot: 0, id: pick(['bouquet', 'fineBouquet'] as const) }]
      : roll < 0.96 ? [{ type: 'sellFlowers', slot: 0, kind: pick([...FLOWER_IDS, 'all'] as const) }] : [];
    step(w, commands);
    if (i % 1000 === 0) {
      toMorning(w);
      mine(w).coins += 50;
      expect(readSave(file(w)).world.flowers).toEqual(w.flowers);
    }
    if ([mine(w).coins, ...Object.values(mine(w).flowerSeeds), ...Object.values(mine(w).picked)].some((n) => n < 0)) throw new Error('negative');
  }
  expect(new Set(kinds(w)).size).toBeGreaterThan(3);
});
