import { expect, test } from 'vitest';
import { BAKE_TABLES, BARGAIN_STAND, COUNTERS, INTERIOR_IDS, INTERIORS, type InteriorId, type ShopId } from '../data/interiors';
import { CROPS } from '../data/crops';
import { PLACES, type Point } from '../data/layout';
import { readSave } from '../save/format';
import { buy, priceNow, refundOf, sellBack, shopItems } from './economy';
import { plant } from './farming';
import { free, move } from './house';
import { regionOf } from './regions';
import { step } from './step';
import { findTarget } from './targeting';
import { mine, testAvatar } from './testing';
import { HOUR, MORNING } from './time';
import type { FriendId, World } from './types';
import { createWorld } from './world';

const SHOPS: [ShopId, FriendId][] = [['shop', 'shopkeeper'], ['bakery', 'baker'], ['flowerShop', 'florist'], ['workshop', 'smith']];
const file = (world: unknown) => ({ format: 'village-game', version: 2, savedAt: 1, picture: '', world: JSON.parse(JSON.stringify(world)) });

function village(children = 1): World {
  const w = createWorld(5);
  w.ideas.push('sunflower', 'strawberry', 'bakery', 'flowerShop', 'workshop');
  const first = w.villagers[0]!;
  w.villagers = (['shopkeeper', 'baker', 'florist', 'smith', 'gardener', 'child'] as FriendId[]).map((id, i) => ({ ...first, id, x: 0, z: 4 + i, spot: 2, waitTicks: 0 }));
  (['a', 'b'] as const).slice(0, children).forEach((id, i) => step(w, [{ type: 'join', slot: i as 0 | 1, avatar: testAvatar(id) }]));
  w.clock = 17 * HOUR;
  return w;
}
const press = (w: World, slot: 0 | 1 = 0) => step(w, [{ type: 'do', slot }]);
const put = (w: World, at: Point, slot: 0 | 1 = 0, facing = Math.PI) => Object.assign(w.players[slot]!, { x: at.x, z: at.z, facing });
const enter = (w: World, place: InteriorId, slot: 0 | 1 = 0) => {
  put(w, { x: PLACES[place].x, z: PLACES[place].z + 0.9 }, slot);
  return press(w, slot);
};
const friend = (w: World, id: FriendId) => w.villagers.find((v) => v.id === id)!;
const morning = (w: World) => {
  w.clock = MORNING - 1;
  return step(w, []);
};

test('outside there is only a door; the counter is inside, and the mat leads out', () => {
  for (const [place, id] of SHOPS) {
    const w = village();
    put(w, { x: PLACES[place].x, z: PLACES[place].z + 0.9 });
    expect(findTarget(w, 0)).toEqual({ kind: 'enter', place });
    expect(press(w)).toContainEqual({ type: 'wentIn', slot: 0 });
    const [p] = w.players;
    expect([regionOf(p!.x), free(w, p!.x, p!.z, 0.4)]).toEqual([place, true]);
    expect(regionOf(friend(w, id).x), id).toBe(place);
    for (const side of [-1, 0, 1]) {
      put(w, { x: COUNTERS[place].x + side * (COUNTERS[place].w / 2), z: COUNTERS[place].z + 0.9 });
      expect(findTarget(w, 0)).toEqual({ kind: place });
    }
    expect(press(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: place });
    put(w, INTERIORS[place].entrance, 0, 0);
    expect(press(w)).toContainEqual({ type: 'wentOut', slot: 0 });
    expect([regionOf(p!.x), free(w, p!.x, p!.z, 0.4)]).toEqual(['village', true]);
    for (let i = 0; i < 5; i++) step(w, []);
    expect(regionOf(friend(w, id).x)).toBe('village');
  }
});

test('buildings that are not there yet have no door, but the seed shop always has', () => {
  const w = village();
  w.villagers = [];
  for (const [place] of SHOPS) {
    put(w, { x: PLACES[place].x, z: PLACES[place].z + 0.9 });
    expect(findTarget(w, 0)?.kind).toBe(place === 'shop' ? 'enter' : undefined);
  }
});

test('the walls hold, every counter can be reached, and the way for the villagers is clear', () => {
  const w = village();
  for (const place of INTERIOR_IDS) {
    const { entrance, x0, x1, aisle, post, side } = INTERIORS[place];
    let at = entrance;
    for (let i = 0; i < 6000; i++) {
      const angle = Math.floor(i / 40) * 2.4;
      at = move(w, at.x, at.z, Math.sin(angle) * 0.2, Math.cos(angle) * 0.2, 0.4);
      if (!free(w, at.x, at.z, 0.39) || regionOf(at.x) !== place) throw new Error('out of the ' + place);
    }
    for (let x = x0 + 0.4; x < x1 - 0.4; x += 0.1) expect(free(w, x, aisle, 0.25), place + ' aisle ' + x).toBe(true);
    if (side === undefined) continue;
    for (let z = post.z; z < aisle; z += 0.1) expect(free(w, side, z, 0.25), place + ' side ' + z).toBe(true);
    for (let x = Math.min(side, post.x); x < Math.max(side, post.x); x += 0.1) expect(free(w, x, post.z, 0.25), place + ' behind ' + x).toBe(true);
  }
});

test('whoever comes late walks around the counter to their place, and out again for a festival', () => {
  for (const [place, id] of SHOPS) {
    const w = village(2);
    const host = friend(w, id);
    put(w, { x: host.x + 2, z: host.z }, 1);
    enter(w, place);
    expect(regionOf(host.x)).toBe('village');
    put(w, { x: -20, z: -20 }, 1);
    Object.assign(host, { x: 10, z: 14 });
    put(w, { x: INTERIORS[place].x0 + 1, z: INTERIORS[place].aisle });
    for (let i = 0; i < 500; i++) {
      step(w, []);
      if (regionOf(host.x) === place && !free(w, host.x, host.z, 0.2)) throw new Error(id + ' walks through something at ' + host.x + ', ' + host.z);
    }
    expect([host.x, host.z], id).toEqual([INTERIORS[place].post.x, INTERIORS[place].post.z]);
    w.calendar = 3;
    morning(w);
    for (let i = 0; i < 500; i++) {
      step(w, []);
      if (regionOf(host.x) === place && !free(w, host.x, host.z, 0.2)) throw new Error(id + ' leaves through something');
    }
    expect(regionOf(host.x)).toBe('village');
    // Shopping goes on without them.
    put(w, { x: COUNTERS[place].x, z: COUNTERS[place].z + 0.9 });
    expect(press(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: place });
  }
});

test('every morning one kind of seed costs half, and giving back never earns anything', () => {
  const w = village();
  mine(w).coins = 1000;
  const seen = new Set<string>();
  for (let day = 0; day < 40; day++) {
    morning(w);
    const { item } = w.bargain;
    if (!item) throw new Error('no bargain');
    seen.add(item);
    expect(shopItems(w)).toContain(item);
    expect(priceNow(w, item)).toBe(Math.ceil(CROPS[item].seedPrice / 2));
    for (const other of shopItems(w)) if (other !== item && other !== 'sprinkler') expect(priceNow(w, other)).toBe(CROPS[other as 'wheat'].seedPrice);
  }
  expect(seen).toEqual(new Set(shopItems(w).filter((id) => id !== 'sprinkler')));
  // Cheap today, dear tomorrow.
  w.bargain.item = 'strawberry';
  const { coins } = mine(w);
  buy(w, mine(w), 'strawberry');
  buy(w, mine(w), 'strawberry');
  w.bargain.item = 'wheat';
  buy(w, mine(w), 'strawberry');
  expect(refundOf(mine(w), 'strawberry')).toBe(CROPS.strawberry.seedPrice);
  while (sellBack(mine(w), 'strawberry'));
  expect(mine(w).coins).toBe(coins);
});

test('seeds that were planted are no longer counted as cheap ones', () => {
  const w = village();
  mine(w).coins = 1000;
  w.bargain.item = 'strawberry';
  buy(w, mine(w), 'strawberry');
  expect(plant(w, mine(w), 0, 'strawberry')).toBe(true);
  w.bargain.item = null;
  buy(w, mine(w), 'strawberry');
  expect(refundOf(mine(w), 'strawberry')).toBe(CROPS.strawberry.seedPrice);
});

test('seeds from a friend keep their full worth after a bargain was planted', () => {
  const w = village();
  mine(w).coins = 1000;
  w.bargain.item = 'strawberry';
  for (let i = 0; i < 3; i++) buy(w, mine(w), 'strawberry');
  for (let i = 0; i < 3; i++) expect(plant(w, mine(w), i, 'strawberry')).toBe(true);
  mine(w).seeds.strawberry += 3;
  expect(refundOf(mine(w), 'strawberry')).toBe(CROPS.strawberry.seedPrice);
});

test('when both children follow each other in, whoever runs the shop walks in and does not pop up', () => {
  const w = village(2);
  const keeper = friend(w, 'shopkeeper');
  put(w, { x: keeper.x + 1, z: keeper.z }, 1);
  enter(w, 'shop', 0);
  put(w, INTERIORS.shop.post.z < 0 ? { x: INTERIORS.shop.x0 + 0.6, z: 0.4 } : INTERIORS.shop.entrance, 0);
  expect(regionOf(keeper.x)).toBe('village');
  enter(w, 'shop', 1);
  expect([keeper.x, keeper.z]).not.toEqual([INTERIORS.shop.post.x, INTERIORS.shop.post.z]);
  put(w, { x: INTERIORS.shop.x0 + 1.4, z: 0.4 }, 1);
  for (let i = 0; i < 400; i++) step(w, []);
  expect([keeper.x, keeper.z]).toEqual([INTERIORS.shop.post.x, INTERIORS.shop.post.z]);
});

test('guests who leave the bakery together do not stand inside each other', () => {
  const w = village();
  enter(w, 'bakery');
  BAKE_TABLES.slice(0, 2).forEach((at, i) => Object.assign(friend(w, (['shopkeeper', 'smith'] as const)[i]!), { x: at.x, z: at.z + 1, visit: { place: 'bakery', as: 'guest', left: 500, x: at.x, z: at.z + 1 } }));
  put(w, INTERIORS.bakery.entrance, 0, 0);
  expect(press(w)).toContainEqual({ type: 'wentOut', slot: 0 });
  step(w, []);
  const [a, b, c] = [friend(w, 'shopkeeper'), friend(w, 'smith'), friend(w, 'baker')];
  for (const v of [a, b, c]) expect(regionOf(v.x)).toBe('village');
  for (const [v, o] of [[a, b], [a, c], [b, c]] as const) expect(Math.hypot(v.x - o.x, v.z - o.z)).toBeGreaterThan(0.7);
});

test('the stand with the bargain opens the shop', () => {
  const w = village();
  put(w, { x: BARGAIN_STAND.x, z: BARGAIN_STAND.z + 1.1 });
  expect(findTarget(w, 0)?.kind).not.toBe('bargain');
  w.bargain.item = 'wheat';
  expect(findTarget(w, 0)).toEqual({ kind: 'bargain' });
  expect(press(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'shop' });
});

test('at a table in the bakery children choose something to eat, never a golden one', () => {
  const w = village();
  const [table] = BAKE_TABLES;
  put(w, { x: table!.x, z: table!.z + 0.9 });
  mine(w).basket.bread.golden = 2;
  expect(findTarget(w, 0)?.kind).not.toBe('table');
  mine(w).basket.bread.normal = 1;
  expect(findTarget(w, 0)).toEqual({ kind: 'table', index: 0 });
  expect(press(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'treat' });
  expect(step(w, [{ type: 'treat', slot: 0, id: 'pizza' }])).toEqual([]);
  expect(step(w, [{ type: 'treat', slot: 0, id: 'bread' }])).toContainEqual({ type: 'ate', slot: 0, id: 'bread', table: 0 });
  expect(mine(w).basket.bread).toEqual({ normal: 0, golden: 2 });
  mine(w).basket.bread.normal = 1;
  put(w, { x: 0, z: 14 });
  expect(step(w, [{ type: 'treat', slot: 0, id: 'bread' }]), 'only at a table').toEqual([]);
});

test('villagers come to sit in the bakery, and eating together makes better friends once a day', () => {
  const w = village();
  enter(w, 'bakery');
  const away = { x: INTERIORS.bakery.x0 + 0.6, z: 0.4 };
  put(w, away);
  const seated = () => w.villagers.find((v) => v.visit?.place === 'bakery' && v.visit.as === 'guest' && v.x === v.visit.x && v.z === v.visit.z);
  for (let i = 0; i < 6000 && !seated(); i++) {
    step(w, []);
    for (const v of w.villagers) if (regionOf(v.x) === 'bakery' && !free(w, v.x, v.z, 0.2)) throw new Error(v.id + ' in a table');
  }
  const guest = seated();
  if (!guest) throw new Error('nobody came');
  const { points } = w.friends[guest.id];
  mine(w).basket.bread.normal = 3;
  put(w, { x: BAKE_TABLES[0]!.x, z: BAKE_TABLES[0]!.z + 0.9 });
  step(w, [{ type: 'treat', slot: 0, id: 'bread' }]);
  expect(w.friends[guest.id].points).toBe(points + 2);
  step(w, [{ type: 'treat', slot: 0, id: 'bread' }]);
  expect(w.friends[guest.id].points).toBe(points + 2);
  morning(w);
  expect(w.friends[guest.id].treated).toBe(false);
});

test('two guests never share a chair', () => {
  const w = village();
  enter(w, 'bakery');
  put(w, { x: INTERIORS.bakery.x0 + 0.6, z: 0.4 });
  for (let i = 0; i < 8000; i++) {
    step(w, []);
    const goals = w.villagers.filter((v) => v.visit?.place === 'bakery' && v.visit.as === 'guest').map((v) => v.visit!.x);
    expect(new Set(goals).size).toBe(goals.length);
  }
});

test('the bargain and the cheap seeds are saved, and older villages open without them', () => {
  const w = village();
  mine(w).coins = 100;
  w.bargain.item = 'sunflower';
  buy(w, mine(w), 'sunflower');
  expect(readSave(file(w)).world.bargain).toEqual({ item: 'sunflower' });
  expect(Object.values(readSave(file(w)).world.packs).concat(readSave(file(w)).world.chest).map((pack) => pack.cheap)).toContainEqual({ sunflower: 1 });
  const old = file(w);
  delete old.world.bargain;
  for (const id of Object.keys(old.world.friends)) delete old.world.friends[id].treated;
  const opened = readSave(old).world;
  expect(opened.bargain).toEqual({ item: null });
  expect(opened.friends.baker.treated).toBe(false);
  const bad = file(w);
  bad.world.bargain = { item: 'sprinkler', cheap: { sunflower: -3 } };
  expect(readSave(bad).world.bargain).toEqual({ item: null });
});
