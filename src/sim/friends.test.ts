import { COUNTERS } from '../data/interiors';
import { expect, test } from 'vitest';
import { BAKE_IDS, MAX_OVENS, RECIPES } from '../data/bakery';
import { FRIEND_IDS, FRIENDS, MAX_HEARTS } from '../data/friends';
import { PLACES } from '../data/layout';
import { readSave } from '../save/format';
import { bake, bakeryOpen, canBake } from './bakery';
import { shopItems } from './economy';
import { addPoints, helps, heartsOf } from './friends';
import { nextRandom } from './rng';
import { type Command, type GameEvent, step } from './step';
import { findTarget } from './targeting';
import { mine, payFor, testAvatar } from './testing';
import { DAY, HOUR, MORNING } from './time';
import type { FriendId, IdeaId, ProductId, Slot, World } from './types';
import { createWorld } from './world';

function village() {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  return { w, p: w.players[0]! };
}
/** Stands in front of a villager, who stays put. */
function visit(w: World, id: FriendId) {
  const v = w.villagers.find((o) => o.id === id)!;
  Object.assign(v, { waitTicks: 9999, seat: null });
  Object.assign(w.players[0]!, { x: v.x, z: v.z + 1, facing: Math.PI });
}
const act = (w: World) => step(w, [{ type: 'do', slot: 0 }]);
const toMorning = (w: World) => {
  w.clock = MORNING - 1;
  return step(w, []);
};
const arrive = (w: World, id: 'newcomer' | 'baker') => w.villagers.push({ ...w.villagers[0]!, id });
const openBakery = (w: World) => {
  w.ideas.push('sprinkler', 'bakery');
  toMorning(w);
};
const has = (w: World, id: ProductId, normal: number, golden = 0) => void (mine(w).basket[id] = { normal, golden });

test('the first hello of a day counts, after that the card opens', () => {
  const { w } = village();
  visit(w, 'gardener');
  expect(act(w)).toContainEqual({ type: 'greeted', slot: 0, villager: 'gardener', hint: 'plant' });
  expect(w.friends.gardener).toMatchObject({ points: 1, hello: true });
  expect(act(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'friend', villager: 'gardener' });
  toMorning(w);
  expect(w.friends.gardener.hello).toBe(false);
});

test('one gift a day; favourites and baked things count more, golden ones are used last', () => {
  const { w } = village();
  has(w, 'carrot', 1, 1);
  has(w, 'sunflower', 1);
  has(w, 'bread', 1);
  const give = (item: ProductId) => {
    const before = w.friends.gardener.points;
    const events = step(w, [{ type: 'giveGift', slot: 0, villager: 'gardener', item }]);
    w.friends.gardener.gifted = false;
    return [events[0]?.type, w.friends.gardener.points - before];
  };
  expect(give('carrot')).toEqual(['gifted', 2]);
  expect(mine(w).basket.carrot).toEqual({ normal: 0, golden: 1 });
  expect(give('sunflower')).toEqual(['gifted', 4]);
  expect(give('bread')).toEqual(['gifted', 4]);
  expect(give('carrot'), 'golden').toEqual(['gifted', 4]);
  expect(give('carrot'), 'nothing left').toEqual([undefined, 0]);
  has(w, 'carrot', 5);
  w.friends.gardener.gifted = true;
  expect(step(w, [{ type: 'giveGift', slot: 0, villager: 'gardener', item: 'carrot' }])).toEqual([]);
  expect(mine(w).basket.carrot.normal).toBe(5);
});

test('every morning brings a wish that this village can grow, and it waits as long as needed', () => {
  const { w } = village();
  toMorning(w);
  expect(w.friends.child.wish).toEqual({ item: 'carrot', count: 4 });
  for (let i = 0; i < 5; i++) toMorning(w);
  expect(w.friends.child.wish).toEqual({ item: 'carrot', count: 4 });
  expect(w.friends.baker.wish, 'not here yet').toBeNull();
  const seen = new Set<ProductId>();
  w.ideas.push('strawberry');
  for (let i = 0; i < 60; i++) {
    w.friends.child.wish = null;
    w.calendar = 1;
    toMorning(w);
    seen.add(w.friends.child.wish!.item);
  }
  expect([...seen].sort()).toEqual(['carrot', 'strawberry']);
});

test('golden things given for a wish are paid as golden', () => {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  w.friends.child.wish = { item: 'watermelon', count: 2 };
  mine(w).basket.watermelon = { normal: 1, golden: 1 };
  expect(step(w, [{ type: 'grantWish', slot: 0, villager: 'child' }])[0]).toMatchObject({ coins: 90 + 270 });
});

test('granting a wish pays what the crate would, brings a present and makes good friends', () => {
  const { w } = village();
  w.ideas.push('sunflower');
  w.friends.child.wish = { item: 'strawberry', count: 3 };
  has(w, 'strawberry', 2);
  expect(step(w, [{ type: 'grantWish', slot: 0, villager: 'child' }]), 'too few').toEqual([]);
  has(w, 'strawberry', 3, 1);
  const worth = () => Object.values(mine(w).seeds).reduce((a, b) => a + b, 0) + Object.values(mine(w).decoBox).reduce((a, b) => a + b, 0);
  const events = step(w, [{ type: 'grantWish', slot: 0, villager: 'child' }]);
  expect(events[0]).toMatchObject({ type: 'wishGranted', slot: 0, villager: 'child', coins: 75 });
  expect([mine(w).coins, w.friends.child.points, w.friends.child.wish]).toEqual([75, 6, null]);
  expect(mine(w).basket.strawberry).toEqual({ normal: 0, golden: 1 });
  expect(worth()).toBeGreaterThan(0);
});

test('hearts are announced, never more than five, and count for the Idea Tree', () => {
  const { w } = village();
  w.friends.shopkeeper.points = 7;
  visit(w, 'shopkeeper');
  expect(act(w)).toContainEqual({ type: 'heart', villager: 'shopkeeper', hearts: 1 });
  expect(w.deeds.hearts).toBe(1);
  expect(addPoints(w, 'shopkeeper', 999)).toEqual([2, 3, 4, 5]);
  expect(addPoints(w, 'shopkeeper', 999)).toEqual([]);
  expect([heartsOf(w, 'shopkeeper'), w.deeds.hearts]).toEqual([MAX_HEARTS, 5]);
});

test('the best friend of the shopkeeper gets a hat', () => {
  const { w } = village();
  w.friends.shopkeeper.points = 39;
  visit(w, 'shopkeeper');
  expect(act(w)).toContainEqual({ type: 'gift', hat: 'starHat' });
});

test('good friends take over chores in the morning', () => {
  const { w } = village();
  arrive(w, 'newcomer');
  w.ideas.push('sunflower');
  w.tiles.forEach((t) => (t.crop = { id: 'carrot', growth: 0, wetGrowth: 0 }));
  w.animals = [{ id: 1, kind: 'chicken', name: 'Pip', color: 0, x: -2, z: 20, facing: 0, goalX: -2, goalZ: 20, waitTicks: 9999, follow: null, petted: false, fed: 0, days: 0 }];
  expect(toMorning(w).some((e) => e.type === 'friendsHelped'), 'no friends yet').toBe(false);
  expect(w.goods).toHaveLength(1);
  for (const id of ['shopkeeper', 'gardener', 'child', 'newcomer'] as const) w.friends[id].points = 16;
  const watered = w.deeds.water;
  const events = toMorning(w);
  expect(events).toContainEqual({ type: 'friendsHelped', helps: ['sunflower', 'can', 'basket', 'chicken'] });
  expect(mine(w).seeds.sunflower).toBe(3);
  expect(w.tiles.filter((t) => t.wetTicks > 0)).toHaveLength(6);
  expect(w.deeds.water, 'ideas fill up by what the children do').toBe(watered);
  expect([w.goods.length, mine(w).basket.egg.normal + mine(w).basket.egg.golden, w.animals[0]!.fed]).toEqual([0, 2, 1]);
  w.tiles.forEach((t) => (t.wetTicks = 0));
  w.friends.gardener.points = 40;
  toMorning(w);
  expect(w.tiles.filter((t) => t.wetTicks > 0)).toHaveLength(12);
  expect(helps(w, 'baker', 1), 'the baker does not live here').toBe(false);
});

test('an animal fed by a friend still enjoys its favourite, and best friends paint animals', () => {
  const { w } = village();
  arrive(w, 'newcomer');
  w.animals = [{ id: 1, kind: 'chicken', name: 'Pip', color: 2, x: -2, z: 20, facing: 0, goalX: -2, goalZ: 20, waitTicks: 0, follow: null, petted: false, fed: 1, days: 0 }];
  has(w, 'carrot', 1);
  has(w, 'sunflower', 1);
  const feed = (crop: 'carrot' | 'sunflower') => step(w, [{ type: 'feed', slot: 0, animal: 1, crop }]).length;
  expect([feed('carrot'), feed('sunflower'), w.animals[0]!.fed]).toEqual([0, 1, 2]);
  const paint = () => {
    step(w, [{ type: 'animalColor', slot: 0, animal: 1 }]);
    return w.animals[0]!.color;
  };
  expect(paint()).toBe(2);
  w.friends.newcomer.points = 40;
  expect([paint(), paint()]).toEqual([3, 0]);
});

test('six hearts and 300 coins: the baker moves in the next morning, with wheat for the shop', () => {
  const { w } = village();
  w.ideas.push('bigCan', 'sprinkler');
  mine(w).coins = 300;
  const buy = () => payFor(w, 'bakery').length;
  w.deeds.hearts = 5;
  expect(buy()).toBe(0);
  w.deeds.hearts = 6;
  expect(buy()).toBe(1);
  expect([mine(w).coins, bakeryOpen(w), shopItems(w).includes('wheat')]).toEqual([0, false, false]);
  expect(toMorning(w)).toContainEqual({ type: 'villagerArrived', id: 'baker' });
  expect([bakeryOpen(w), shopItems(w).includes('wheat')]).toEqual([true, true]);
  expect(toMorning(w).some((e) => e.type === 'villagerArrived')).toBe(false);
});

test('every bake is worth clearly more than what goes in', () => {
  const w = createWorld(1);
  for (const id of BAKE_IDS) {
    const parts = Object.entries(RECIPES[id].needs) as [ProductId, number][];
    for (const [part, count] of parts) has(w, part, count);
    mine(w).coins = 0;
    step(w, []);
    const { sellPrice } = RECIPES[id];
    const raw = parts.reduce((sum, [part, count]) => sum + count * ({ wheat: 18, sunflower: 12, carrot: 5, strawberry: 25, tomato: 40, pumpkin: 60, egg: 30, mushroom: 14, berries: 10, pineapple: 125, coconut: 20, banana: 16 } as Record<string, number>)[part]!, 0);
    expect(sellPrice, id).toBeGreaterThan(raw * 1.3);
  }
});

test('hand in, play on, collect it warm', () => {
  const { w, p } = village();
  openBakery(w);
  w.villagers = w.villagers.filter((v) => v.id === 'baker');
  Object.assign(w.villagers[0]!, { x: -13, z: 0, waitTicks: 99999 });
  Object.assign(p, { x: COUNTERS.bakery.x, z: COUNTERS.bakery.z + 0.9, facing: Math.PI });
  expect(act(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'bakery' });
  has(w, 'wheat', 3);
  expect(step(w, [{ type: 'bake', slot: 0, id: 'bread' }])).toContainEqual({ type: 'baking', slot: 0, id: 'bread' });
  expect(mine(w).basket.wheat.normal).toBe(0);
  const events: GameEvent[] = [];
  for (let i = 0; i < RECIPES.bread.hours * HOUR; i++) events.push(...step(w, []));
  expect(events.filter((e) => e.type === 'bakeReady')).toEqual([{ type: 'bakeReady', id: 'bread' }]);
  expect(findTarget(w, 0)).toEqual({ kind: 'bakery' });
  expect(act(w)).toContainEqual({ type: 'bakeTaken', slot: 0, items: ['bread'], golden: false });
  expect([mine(w).basket.bread.normal, w.oven.length]).toEqual([1, 0]);
});

test('one golden ingredient makes a golden bake, and no more gold is used than needed', () => {
  const w = createWorld(1);
  has(w, 'wheat', 5, 2);
  expect(bake(w, mine(w), 'bread')).toBe(true);
  expect(mine(w).basket.wheat).toEqual({ normal: 3, golden: 1 });
  expect(w.oven[0]!.golden).toBe(true);
  has(w, 'wheat', 0, 3);
  expect(bake(w, mine(w), 'bread')).toBe(true);
  has(w, 'wheat', 99);
  expect(bake(w, mine(w), 'bread')).toBe(true);
  expect(w.oven).toHaveLength(MAX_OVENS);
  expect(canBake(w, mine(w), 'bread'), 'ovens are full').toBe(false);
});

test('villagers seek each other out and stop for a chat', () => {
  const w = createWorld(4);
  let together = 0;
  for (let i = 0; i < 3 * DAY; i++) {
    step(w, []);
    const [a, b] = w.villagers;
    if (a!.waitTicks > 0 && b!.waitTicks > 0 && Math.hypot(a!.x - b!.x, a!.z - b!.z) < 1.3) together++;
  }
  expect(together).toBeGreaterThan(400);
});

test('older villages start with new friends, and friendships and ovens are kept', () => {
  const file = (world: World) => ({ format: 'village-game', version: 3, savedAt: 1, picture: '', world });
  const old = JSON.parse(JSON.stringify(createWorld(1)));
  for (const key of ['friends', 'oven']) delete old[key];
  delete old.chest.seeds.wheat;
  delete old.deeds.hearts;
  for (const id of ['wheat', ...BAKE_IDS]) delete old.chest.basket[id];
  for (const v of old.villagers) delete v.chat;
  expect(readSave(file(old)).world).toEqual(createWorld(1));
  const { w } = village();
  openBakery(w);
  Object.assign(w.friends.baker, { points: 12, wish: { item: 'egg', count: 1 } });
  w.oven = [{ id: 'pizza', golden: true, ticks: 40 }];
  const { world } = readSave(file(w));
  expect([world.friends, world.oven]).toEqual([w.friends, w.oven]);
  w.friends.baker.points = -1;
  expect(() => readSave(file(w))).toThrow();
});

test('whatever stood where the bakery comes is kept', () => {
  const { w } = village();
  w.animals = [{ id: 1, kind: 'chicken', name: 'Pip', color: 0, x: -19, z: 7.5, facing: 0, goalX: -19, goalZ: 7.5, waitTicks: 0, follow: null, petted: false, fed: 0, days: 0 }];
  w.fences = [{ gx: -19, gz: 7 }];
  w.decorations = [{ id: 2, kind: 'bench', gx: -18, gz: 8, turn: 0, color: 0 }];
  w.goods = [{ id: 'egg', golden: true, x: -19, z: 7.5 }];
  const { world } = readSave({ format: 'village-game', version: 3, savedAt: 1, picture: '', world: JSON.parse(JSON.stringify(w)) });
  expect([world.fences, mine(world).fencePieces, world.decorations, mine(world).decoBox.bench]).toEqual([[], 1, [], 1]);
  for (let i = 0; i < DAY; i++) step(world, []);
  const [hen] = world.animals;
  const inside = Math.abs(hen!.x + 19) < 2.5 && Math.abs(hen!.z - 7.5) < 2;
  expect(inside, 'the hen walks out').toBe(false);
  const good = world.goods.find((g) => g.golden);
  expect(!good || Math.abs(good.x + 19) > 2.5 || Math.abs(good.z - 7.5) > 2 || mine(world).basket.egg.golden > 0, 'the egg can be reached').toBe(true);
});

test('a new neighbour is introduced before the helpers', () => {
  const { w } = village();
  w.ideas.push('sprinkler', 'bakery');
  w.friends.child.points = 40;
  const types = toMorning(w).map((e) => e.type);
  expect(types.indexOf('friendsHelped')).toBeGreaterThan(types.indexOf('villagerArrived'));
});

test('two wild friends break nothing', { timeout: 60_000 }, () => {
  for (let seed = 1; seed <= 3; seed++) {
    const w = createWorld(seed);
    const dice = createWorld(seed + 500);
    const roll = (n: number) => Math.floor(nextRandom(dice) * n);
    const pick = <T>(list: readonly T[]) => list[roll(list.length)]!;
    step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
    w.ideas.push(...(['sunflower', 'bigCan', 'strawberry', 'sprinkler', 'bakery'] as IdeaId[]));
    const products = Object.keys(mine(w).basket) as ProductId[];
    for (let i = 0; i < 40_000; i++) {
      if (i % 50 === 0) mine(w).basket[pick(products)][pick(['normal', 'golden'] as const)]++;
      const slot = roll(2) as Slot;
      const villager = pick(FRIEND_IDS);
      const all: Command[] = [
        { type: 'giveGift', slot, villager, item: pick(products) }, { type: 'grantWish', slot, villager }, { type: 'bake', slot, id: pick(BAKE_IDS) },
        { type: 'do', slot }, { type: 'move', slot, x: roll(3) - 1, z: roll(3) - 1 }, { type: 'animalColor', slot, animal: 1 },
      ];
      if (i % 700 === 0) Object.assign(w.players[slot]!, pick([PLACES.bakery, w.villagers[0]!]));
      step(w, [pick(all)]);
      if (Object.values(mine(w).basket).some((b) => b.normal < 0 || b.golden < 0)) throw new Error('less than nothing');
      if (i % 5000 === 0) expect(readSave({ format: 'village-game', version: 3, savedAt: i, picture: '', world: w }).world.friends).toEqual(w.friends);
    }
    expect(Math.max(...FRIEND_IDS.map((id) => heartsOf(w, id)))).toBeGreaterThan(1);
  }
  expect(Object.keys(FRIENDS)).toHaveLength(9);
});
