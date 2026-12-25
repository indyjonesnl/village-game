import { COUNTERS } from '../data/interiors';
import { expect, test } from 'vitest';
import { DECORATIONS, SHOP_DECOS } from '../data/decorations';
import { FIND_IDS, FOSSIL_IDS, GEM_IDS, INSECT_IDS, MUSEUM_PRESENTS } from '../data/finds';
import { CAVE_ENTRANCE, CAVE_EXIT, CAVE_MOUTH, CARTS, HALLS, MOUNTAIN_ENTRANCE, MOUNTAIN_GATE, ORES, TAPS } from '../data/mountains';
import { CRAFT_IDS, CRAFTS } from '../data/workshop';
import { PLACES, tileCenter, WORKSHOP } from '../data/layout';
import { readSave } from '../save/format';
import { fits } from './decorations';
import { basketCount } from './economy';
import { isWet, ripeAt } from './farming';
import { free, move } from './house';
import { hallOpen } from './mountains';
import { heldChoices } from './players';
import { regionOf } from './regions';
import { nextRandom } from './rng';
import { type Command, type GameEvent, step } from './step';
import { findTarget } from './targeting';
import { mine, payFor, testAvatar } from './testing';
import { MORNING } from './time';
import type { CraftId, Slot, World } from './types';
import { gemsOf } from './workshop';
import { createWorld, fieldFor } from './world';

const file = (world: World) => ({ format: 'village-game', version: 2, savedAt: 1, picture: '', world });
function village(...ideas: World['ideas']) {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
  w.ideas.push(...ideas);
  return { w, p: w.players[0]!, q: w.players[1]! };
}
const act = (w: World, slot: Slot = 0) => step(w, [{ type: 'do', slot }]);
const toMorning = (w: World) => {
  w.clock = MORNING - 1;
  return step(w, []);
};
const stock = (w: World, wood: number, stone: number, gems: number) => {
  mine(w).basket.wood.normal = wood;
  mine(w).basket.stone.normal = stone;
  mine(w).basket.quartz.normal = gems;
};
function smithy() {
  const v = village('forestPath', 'mountainPath', 'workshop');
  toMorning(v.w);
  v.w.villagers = v.w.villagers.filter((n) => n.id === 'smith').map((n) => ({ ...n, x: 0, z: 14, waitTicks: 1e6 }));
  mine(v.w).coins = 10_000;
  return v;
}

test('six different insects lead to the mountains, and one child can go there and back', () => {
  const { w, p, q } = village('sunflower', 'bigField', 'forestPath');
  mine(w).coins = 400;
  w.found = INSECT_IDS.slice(0, 5);
  w.deeds.insects = 5;
  expect(payFor(w, 'mountainPath')).toEqual([]);
  Object.assign(p, { x: -188, z: 0, facing: 0, held: 'net' });
  w.insects = [{ id: 1, kind: INSECT_IDS[5]!, x: -188, z: 1, toX: -188, toZ: 1, rest: 1000, misses: 0 }];
  act(w);
  expect(w.deeds.insects).toBe(6);
  expect(payFor(w, 'mountainPath')).toContainEqual({ type: 'ideaBought', slot: 0, id: 'mountainPath' });
  Object.assign(p, { x: PLACES.mountainGate.x, z: PLACES.mountainGate.z + 1, facing: Math.PI });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'mountains' });
  expect([regionOf(p.x), regionOf(q.x)]).toEqual(['mountains', 'village']);
  expect(act(w).some((e) => e.type === 'travelled'), 'pressing twice does not bounce').toBe(false);
  Object.assign(p, { x: CAVE_MOUTH.x, z: CAVE_MOUTH.z + 1, facing: Math.PI });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'cave' });
  expect(regionOf(p.x)).toBe('cave');
  expect(act(w).some((e) => e.type === 'travelled')).toBe(false);
  Object.assign(p, { x: CAVE_EXIT.x, z: CAVE_EXIT.z - 1, facing: 0 });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'mountains' });
  expect(Math.hypot(p.x - CAVE_MOUTH.x, p.z - CAVE_MOUTH.z), 'outside the cave, not at the gate').toBeLessThan(3);
  Object.assign(p, { x: MOUNTAIN_GATE.x, z: MOUNTAIN_GATE.z - 1, facing: 0 });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'village' });
  expect(Math.hypot(p.x - PLACES.mountainGate.x, p.z - PLACES.mountainGate.z)).toBeLessThan(3);
});

test('three taps break off a stone; the rock stays, and glitters again next morning', () => {
  const { w, p } = village('mountainPath');
  expect(heldChoices(w, mine(w))).toContain('pickaxe');
  toMorning(w);
  const rock = ORES[0]!;
  Object.assign(p, { x: rock.x, z: rock.z + 1.6, facing: Math.PI, held: 'carrot' });
  expect(findTarget(w, 0)).toEqual({ kind: 'rock', index: 0 });
  expect(act(w)).toContainEqual({ type: 'mined', slot: 0, rock: 0, x: rock.x, z: rock.z, stone: false });
  expect(p.held, 'the pickaxe is taken out by itself').toBe('pickaxe');
  act(w);
  expect(mine(w).basket.stone.normal).toBe(0);
  expect(act(w)).toContainEqual({ type: 'mined', slot: 0, rock: 0, x: rock.x, z: rock.z, stone: true });
  expect([mine(w).basket.stone.normal, w.deeds.materials, findTarget(w, 0)]).toEqual([1, 1, null]);
  toMorning(w);
  expect(findTarget(w, 0)).toEqual({ kind: 'rock', index: 0 });
});

test('gems and fossils turn up at least once in every four rocks, and all ten can be found', () => {
  const { w, p } = village('mountainPath', 'crystalHall', 'ancientHall');
  let empty = 0;
  let worst = 0;
  for (let day = 0; day < 60; day++) {
    toMorning(w);
    ORES.forEach((rock, index) => {
      Object.assign(p, { x: rock.x, z: rock.z + 1.6, facing: Math.PI });
      expect(findTarget(w, 0)).toEqual({ kind: 'rock', index });
      const events = [act(w), act(w), act(w)].flat();
      empty = events.some((e) => e.type === 'found') ? 0 : empty + 1;
      worst = Math.max(worst, empty);
    });
  }
  expect(worst).toBeLessThanOrEqual(3);
  expect(worst).toBeGreaterThan(0);
  for (const id of [...GEM_IDS, ...FOSSIL_IDS]) expect(w.found, id).toContain(id);
  expect([GEM_IDS.length, FOSSIL_IDS.length, FIND_IDS.length]).toEqual([6, 4, 56]);
});

test('the deeper halls open with ideas, and the mine cart rides around all open halls', () => {
  const { w, p } = village('mountainPath');
  toMorning(w);
  const beside = (hall: number) => Object.assign(p, { x: CARTS[hall]!.x, z: CARTS[hall]!.z + 1.3, facing: Math.PI });
  beside(0);
  expect(findTarget(w, 0)?.kind).not.toBe('mineCart');
  expect(w.rocks.filter((n) => n > 0)).toHaveLength(ORES.filter((o) => o.hall <= 1).length);
  mine(w).coins = 5000;
  w.deeds.materials = 100;
  payFor(w, 'crystalHall');
  expect(ORES.every((o, i) => o.hall !== 2 || w.rocks[i] === TAPS), 'the new hall has rocks at once').toBe(true);
  payFor(w, 'ancientHall');
  const hallOf = () => HALLS.findIndex((h) => p.x > h.x0 && p.x < h.x1);
  for (const next of [1, 2, 0]) {
    beside(hallOf());
    expect(act(w)).toContainEqual({ type: 'rode', slot: 0 });
    expect(hallOf()).toBe(next);
    expect(act(w).some((e) => e.type === 'rode'), 'one press, one ride').toBe(false);
  }
  expect(HALLS.map((_, i) => hallOpen(village('mountainPath').w, i))).toEqual([true, false, false]);
});

test('nobody gets stuck on the slope or in the halls', () => {
  const { w } = village('mountainPath', 'crystalHall', 'ancientHall');
  const starts = [MOUNTAIN_ENTRANCE, { x: CAVE_MOUTH.x, z: CAVE_MOUTH.z + 1.8 }, CAVE_ENTRANCE, ...CARTS.map(({ x, z }) => ({ x, z: z + 1.3 }))];
  for (const start of starts) {
    let at = { ...start };
    expect(free(w, at.x, at.z, 0.4), JSON.stringify(start)).toBe(true);
    for (let i = 0; i < 12_000; i++) {
      const angle = Math.floor(i / 60) * 2.4;
      at = move(w, at.x, at.z, Math.sin(angle) * 0.2, Math.cos(angle) * 0.2, 0.4);
      if (!free(w, at.x, at.z, 0.4) || regionOf(at.x) !== regionOf(start.x)) throw new Error(`off the map at ${at.x}, ${at.z}`);
    }
  }
  for (const { x, z } of ORES) expect(free(w, x, z + 1.6, 0.4), `${x}, ${z}`).toBe(true);
});

test('selling everything also keeps stones and gems, but not fossils', () => {
  const { w } = village('mountainPath');
  stock(w, 1, 2, 3);
  expect(basketCount(mine(w))).toBe(0);
  mine(w).basket.ammonite.normal = 1;
  step(w, [{ type: 'sell', slot: 0, crop: 'all' }]);
  expect([mine(w).basket.wood.normal, mine(w).basket.stone.normal, mine(w).basket.quartz.normal, mine(w).basket.ammonite.normal]).toEqual([1, 2, 3, 0]);
  step(w, [{ type: 'sell', slot: 0, crop: 'quartz' }]);
  expect(mine(w).basket.quartz.normal).toBe(2);
});

test('the smith moves in the morning after the idea, and the workshop opens', () => {
  const { w, p } = village('forestPath', 'mountainPath');
  mine(w).coins = 300;
  w.deeds.materials = 10;
  payFor(w, 'workshop');
  Object.assign(p, { x: PLACES.workshop.x, z: PLACES.workshop.z + 0.8, facing: Math.PI });
  expect(findTarget(w, 0)?.kind).not.toBe('workshop');
  expect(toMorning(w)).toContainEqual({ type: 'villagerArrived', id: 'smith' });
  w.villagers = w.villagers.filter((v) => v.id === 'smith').map((v) => ({ ...v, x: 0, z: 14, waitTicks: 1e6 }));
  expect(act(w)).toContainEqual({ type: 'wentIn', slot: 0 });
  Object.assign(p, { x: COUNTERS.workshop.x, z: COUNTERS.workshop.z + 0.9 });
  expect(act(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'workshop' });
});

test('making something takes exactly its materials and coins, ordinary and cheap gems first', () => {
  const { w, p } = smithy();
  const { wood, stone, gems, coins } = CRAFTS.bigSprinkler;
  stock(w, wood, stone, 0);
  mine(w).coins = coins;
  expect(step(w, [{ type: 'craft', slot: 0, id: 'bigSprinkler' }]), 'no gem yet').toEqual([]);
  mine(w).basket.diamond = { normal: 1, golden: 0 };
  mine(w).basket.quartz = { normal: gems, golden: 1 };
  expect(step(w, [{ type: 'craft', slot: 0, id: 'bigSprinkler' }])).toContainEqual({ type: 'crafted', slot: 0, id: 'bigSprinkler' });
  expect([mine(w).basket.wood.normal, mine(w).basket.stone.normal, mine(w).basket.quartz, mine(w).basket.diamond.normal, mine(w).coins]).toEqual([0, 0, { normal: 0, golden: 1 }, 1, 0]);
  expect([mine(w).bigSprinklers, p.held, gemsOf(mine(w))]).toEqual([1, 'bigSprinkler', 2]);
  expect(step(village('mountainPath').w, [{ type: 'craft', slot: 0, id: 'logBench' }]), 'not without the smith').toEqual([]);
});

test('nothing needs more than two mornings of materials', () => {
  const [logs, rocks] = [6, ORES.filter((o) => o.hall <= 1).length];
  for (const id of CRAFT_IDS) {
    const { wood, stone, gems } = CRAFTS[id];
    expect(wood, id).toBeLessThanOrEqual(logs * 2);
    expect(stone, id).toBeLessThanOrEqual(rocks * 2);
    expect(gems, id).toBeLessThanOrEqual(2);
  }
});

test('a large sprinkler waters five by five, and can be picked up again', () => {
  const { w, p } = village('sunflower', 'bigField', 'wideField', 'hugeField');
  w.tiles = fieldFor(w.ideas);
  mine(w).bigSprinklers = 1;
  p.held = 'bigSprinkler';
  const index = w.tiles.findIndex((t) => t.gx === 1 && t.gz === 1);
  Object.assign(p, tileCenter(w.tiles[index]!));
  expect(findTarget(w, 0)).toEqual({ kind: 'tile', index, action: 'placeSprinkler' });
  act(w);
  expect([w.tiles[index]!.sprinkler, w.tiles[index]!.big, mine(w).bigSprinklers]).toEqual([true, true, 0]);
  w.tiles.forEach((t, i) => expect(isWet(w, i), `${t.gx},${t.gz}`).toBe(i !== index && Math.abs(t.gx - 1) <= 2 && Math.abs(t.gz - 1) <= 2));
  expect(readSave(file(w)).world.tiles[index]!.big).toBe(true);
  w.tiles.forEach((t, i) => i !== index && (t.crop = { id: 'carrot', growth: 0, wetGrowth: 0 }));
  act(w);
  expect([w.tiles[index]!.sprinkler, w.tiles[index]!.big, mine(w).bigSprinklers, mine(w).sprinklers]).toEqual([false, undefined, 1, 0]);
});

test('a feeder on the grass gives every animal its favourite each morning; one is enough', () => {
  const { w } = smithy();
  stock(w, 50, 50, 5);
  w.animals = [0, 1].map((i) => ({ id: i + 1, kind: 'bunny', name: 'Pip', color: 0, x: -4 + i, z: 19, facing: 0, goalX: 0, goalZ: 0, waitTicks: 99, follow: null, petted: false, fed: 0, days: 0 }));
  step(w, [{ type: 'craft', slot: 0, id: 'feeder' }]);
  expect(mine(w).decoBox.feeder).toBe(1);
  expect(step(w, [{ type: 'craft', slot: 1, id: 'feeder' }])).toEqual([]);
  toMorning(w);
  expect(w.animals.map((a) => a.fed), 'not from inside the box').toEqual([0, 0]);
  mine(w).decoBox.feeder = 0;
  w.decorations = [{ id: 1, kind: 'feeder', gx: 2, gz: 19, turn: 0, color: 0 }];
  expect(step(w, [{ type: 'craft', slot: 1, id: 'feeder' }])).toEqual([]);
  expect(toMorning(w)).toContainEqual({ type: 'friendsHelped', helps: ['feeder'] });
  expect(w.animals.map((a) => a.fed)).toEqual([2, 2]);
});

test('the collecting cart brings in ripe crops when asked, never golden ones, and sells nothing', () => {
  const { w, p } = smithy();
  w.decorations = [{ id: 1, kind: 'collectCart', gx: 2, gz: 19, turn: 0, color: 0 }];
  Object.assign(p, { x: 2, z: 20.4, facing: Math.PI, held: 'carrot' });
  w.tiles[0]!.crop = { id: 'pumpkin', growth: ripeAt('pumpkin'), wetGrowth: ripeAt('pumpkin') };
  w.tiles[1]!.crop = { id: 'carrot', growth: ripeAt('carrot'), wetGrowth: 0 };
  w.tiles[2]!.crop = { id: 'carrot', growth: 5, wetGrowth: 0 };
  const { coins } = mine(w);
  for (let i = 0; i < 50; i++) step(w, []);
  expect(w.tiles[0]!.crop, 'only when asked').not.toBeNull();
  expect(findTarget(w, 0)).toEqual({ kind: 'deco', id: 1, action: 'use' });
  expect(act(w)).toContainEqual({ type: 'cartCame', slot: 0, x: 2, z: 19, crops: 2 });
  expect([mine(w).basket.pumpkin, mine(w).basket.carrot, mine(w).coins]).toEqual([{ normal: 1, golden: 0 }, { normal: 1, golden: 0 }, coins]);
  expect([w.tiles[0]!.crop, w.tiles[1]!.crop, w.tiles[2]!.crop?.id]).toEqual([null, null, 'carrot']);
  expect([w.deeds.harvest, w.deeds.harvestPumpkin]).toEqual([2, 1]);
  expect(act(w), 'an empty cart says so').toContainEqual({ type: 'cartCame', slot: 0, x: 2, z: 19, crops: 0 });
});

test('things from the workshop make the village cosier, except the helpers, and cannot be bought', () => {
  const { w, p } = smithy();
  stock(w, 99, 99, 9);
  const pieces = CRAFT_IDS.filter((id): id is Exclude<CraftId, 'bigSprinkler'> => id !== 'bigSprinkler');
  expect(pieces).toHaveLength(8);
  for (const id of pieces) {
    expect(SHOP_DECOS).not.toContain(id);
    expect(DECORATIONS[id].home).toBeUndefined();
    step(w, [{ type: 'craft', slot: 0, id }]);
    expect([p.held, p.deco]).toEqual(['decoBox', id]);
    w.decorations = [];
    Object.assign(p, { x: -2, z: 21, facing: Math.PI });
    const cosy = w.cosy.length;
    expect(act(w).some((e) => e.type === 'decoPlaced'), id).toBe(true);
    expect(w.cosy.length - cosy, id).toBe(['feeder', 'collectCart'].includes(id) ? 0 : 1);
  }
  expect(readSave(file(w)).world.cosy).toEqual(w.cosy);
});

test('a good friend, the smith brings wood and stone', () => {
  const { w } = smithy();
  stock(w, 0, 0, 0);
  w.friends.smith.points = 16;
  expect(toMorning(w)).toContainEqual({ type: 'friendsHelped', helps: ['wood'] });
  expect([mine(w).basket.wood.normal, mine(w).basket.stone.normal, w.deeds.materials]).toEqual([1, 1, 0]);
  w.friends.smith.points = 39;
  w.friends.smith.hello = false;
  Object.assign(w.players[0]!, { x: 0, z: 15, facing: Math.PI });
  expect(act(w)).toContainEqual({ type: 'gift', hat: 'minerHat' });
  toMorning(w);
  expect([mine(w).basket.wood.normal, mine(w).basket.stone.normal]).toEqual([3, 3]);
});

test('the museum has presents at 32 and at 40', () => {
  expect(MUSEUM_PRESENTS.map((p) => p.count)).toEqual([4, 8, 12, 18, 24, 32, 40, 48, 56]);
  const { w } = village();
  w.villagers.push({ ...w.villagers[0]!, id: 'curator' });
  w.found = [...FIND_IDS];
  w.given = FIND_IDS.slice(0, 31);
  expect(step(w, [{ type: 'donate', slot: 0, id: FIND_IDS[31]! }])).toContainEqual({ type: 'giftPiece', kind: 'dinoStatue' });
  w.given = FIND_IDS.slice(0, 39);
  expect(step(w, [{ type: 'donate', slot: 0, id: FIND_IDS[39]! }])).toContainEqual({ type: 'gift', hat: 'gemCrown' });
});

test('decorations may stand on the slope, not in the cave or on the workshop, and old ones go back in the box', () => {
  const { w } = village('mountainPath');
  expect(fits(w, 'bench', -276, 3, 0)).toBe(true);
  expect(fits(w, 'bush', MOUNTAIN_GATE.x, 8, 0)).toBe(false);
  expect(fits(w, 'bush', -351, 0, 0)).toBe(false);
  w.decorations = [{ id: 1, kind: 'bench', gx: Math.round(WORKSHOP.x), gz: WORKSHOP.z, turn: 0, color: 0 }];
  const { world } = readSave(file(w));
  expect([world.decorations.length, mine(world).decoBox.bench]).toEqual([0, 1]);
});

test('older villages open unchanged, wood that was saved up counts, and nonsense is refused', () => {
  const old = JSON.parse(JSON.stringify(createWorld(1)));
  for (const key of ['rocks', 'dull']) delete old[key];
  delete old.chest.bigSprinklers;
  for (const key of ['materials', 'insects']) delete old.deeds[key];
  for (const id of ['stone', ...GEM_IDS, ...FOSSIL_IDS]) delete old.chest.basket[id];
  delete old.friends.smith;
  for (const id of CRAFT_IDS) delete old.chest.decoBox[id];
  delete old.chest.decoBox.dinoStatue;
  expect(readSave(file(old)).world).toEqual(createWorld(1));
  mine(old).basket.wood.normal = 7;
  old.found = ['moth', 'crab', 'firefly'];
  expect(readSave(file(old)).world.deeds).toMatchObject({ materials: 7, insects: 2, finds: 3 });
  const { w } = village('mountainPath');
  toMorning(w);
  w.rocks[2] = 1;
  expect(readSave(file({ ...w, ideas: ['mountainPath'] })).world.rocks).toEqual(w.rocks);
  w.rocks[0] = 99;
  expect(() => readSave(file(w))).toThrow();
});

test('two wild children in the mountains break nothing', { timeout: 60_000 }, () => {
  let mined = 0;
  let rides = 0;
  let made = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const { w } = village('forestPath', 'mountainPath', 'crystalHall', 'ancientHall', 'workshop');
    w.rng = seed;
    mine(w).coins = 5000;
    mine(w).basket.wood.normal = 60;
    const dice = createWorld(seed + 30);
    const roll = (n: number) => Math.floor(nextRandom(dice) * n);
    const heading = [0, 0];
    toMorning(w);
    const starts = [MOUNTAIN_ENTRANCE, CAVE_ENTRANCE, { x: CARTS[1]!.x, z: 0 }];
    for (const p of w.players) Object.assign(p, starts[p.slot]);
    for (let i = 0; i < 20_000; i++) {
      const commands: Command[] = [];
      for (const slot of [0, 1] as Slot[]) {
        if (roll(40) === 0) heading[slot] = nextRandom(dice) * 7;
        if (roll(80) < 60) commands.push({ type: 'move', slot, x: Math.sin(heading[slot]!), z: Math.cos(heading[slot]!) });
        const all: Command[] = [{ type: 'do', slot }, { type: 'do', slot }, { type: 'cycle', slot, dir: 1 }, { type: 'hop', slot }, { type: 'craft', slot, id: CRAFT_IDS[roll(CRAFT_IDS.length)]! }];
        if (roll(8) === 0) commands.push(all[roll(all.length)]!);
        if (roll(1500) === 0) Object.assign(w.players[slot]!, starts[roll(3)], { seat: null });
      }
      const events: GameEvent[] = step(w, commands);
      mined += events.filter((e) => e.type === 'mined' && e.stone).length;
      rides += events.filter((e) => e.type === 'rode').length;
      made += events.filter((e) => e.type === 'crafted').length;
      for (const p of w.players) if (!p.seat && regionOf(p.x) !== 'village' && !free(w, p.x, p.z, 0.39)) throw new Error(`stuck at ${p.x}, ${p.z}`);
      if (Object.values(mine(w).basket).some((b) => b.normal < 0 || b.golden < 0) || mine(w).coins < 0) throw new Error('less than nothing');
      if (i % 4000 === 0) expect(readSave(file({ ...w, tiles: createWorld(1).tiles, ideas: ['mountainPath'] })).world.found).toEqual(w.found);
    }
  }
  expect(mined).toBeGreaterThan(10);
  expect(rides).toBeGreaterThan(3);
  expect(made).toBeGreaterThan(5);
});
