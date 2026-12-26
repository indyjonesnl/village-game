import { expect, test } from 'vitest';
import { isFarmTile } from './farms';
import { ANIMALS } from '../data/animals';
import { RECIPES } from '../data/bakery';
import { CROPS } from '../data/crops';
import { FIND_IDS, MUSEUM_PRESENTS, SEA_IDS, SHELL_IDS } from '../data/finds';
import { IDEAS } from '../data/ideas';
import { BEACH_BOAT, CHESTS, ISLAND_ENTRANCE, ISLAND_GATE, ISLAND_PALMS, LAGOON, LIGHT, MAX_CORALS, REEF_ENTRANCE, SHAKES } from '../data/island';
import { readSave } from '../save/format';
import { animalFree } from './animals';
import { fits } from './decorations';
import { sellPrice, shopItems } from './economy';
import { free, move } from './house';
import { regionOf } from './regions';
import { nextRandom } from './rng';
import { type Command, type GameEvent, step } from './step';
import { findTarget } from './targeting';
import { mine, payFor, testAvatar } from './testing';
import { MORNING } from './time';
import type { Animal, Slot, World } from './types';
import { createWorld, fieldFor } from './world';

const file = (world: World) => ({ format: 'village-game', version: 3, savedAt: 1, picture: '', world });
function village(open = true) {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
  w.ideas.push('sunflower', 'strawberry', 'beachPath', 'museum');
  w.tiles = [...fieldFor(w.ideas), ...w.tiles.filter(isFarmTile)];
  if (open) {
    mine(w).coins = 500;
    w.deeds.finds = 15;
    payFor(w, 'boat');
  }
  return { w, p: w.players[0]!, q: w.players[1]! };
}
const act = (w: World, slot: Slot = 0) => step(w, [{ type: 'do', slot }]);
const toMorning = (w: World) => {
  w.clock = MORNING - 1;
  return step(w, []);
};
const animal = (id: number, kind: Animal['kind']): Animal => ({ id, kind, name: `N${id}`, color: 0, x: 0, z: 19, facing: 0, goalX: 0, goalZ: 19, waitTicks: 9999, follow: null, petted: false, fed: 0, days: 0 });
const beside = (w: World, at: { x: number; z: number }, away = 1.2) => Object.assign(w.players[0]!, { x: at.x, z: at.z + away, facing: Math.PI, held: 'carrot' });

test('the boat sails from the jetty to the island and back, for one child at a time', () => {
  const { w, p, q } = village(false);
  Object.assign(p, { x: BEACH_BOAT.x - 1.6, z: BEACH_BOAT.z, facing: Math.PI / 2 });
  expect(free(w, p.x, p.z, 0.4), 'on the jetty').toBe(true);
  expect(findTarget(w, 0)).toBeNull();
  w.ideas.push('boat');
  expect(findTarget(w, 0)).toEqual({ kind: 'gate', to: 'island' });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'island' });
  expect([regionOf(p.x), regionOf(q.x)]).toEqual(['island', 'village']);
  expect(act(w).some((e) => e.type === 'travelled'), 'pressing twice does not bounce').toBe(false);
  Object.assign(p, { x: ISLAND_GATE.x, z: ISLAND_GATE.z - 1.2, facing: 0 });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'beach' });
  expect([regionOf(p.x), free(w, p.x, p.z, 0.4), Math.hypot(p.x - BEACH_BOAT.x, p.z - BEACH_BOAT.z) < 4]).toEqual(['beach', true, true]);
  expect(act(w).some((e) => e.type === 'travelled')).toBe(false);
  expect(IDEAS.find((i) => i.id === 'boat')).toMatchObject({ needs: 'museum', deed: 'finds', count: 15, coins: 500 });
});

test('the boat can be boarded all along its side, whichever way a child looks', () => {
  const { w, p } = village();
  for (const z of [-9, -8, -7])
    for (const facing of [Math.PI, Math.PI / 2, 0]) {
      Object.assign(p, { x: -95.6, z, facing });
      expect(findTarget(w, 0), `${z}, ${facing}`).toEqual({ kind: 'gate', to: 'island' });
    }
  Object.assign(p, { x: -95.8, z: -8, facing: Math.PI, held: 'rod' });
  expect(findTarget(w, 0), 'with a rod in hand, the water comes first').not.toEqual({ kind: 'gate', to: 'island' });
  Object.assign(p, { facing: Math.PI / 2 });
  expect(findTarget(w, 0), 'unless the boat is straight ahead').toEqual({ kind: 'gate', to: 'island' });
  Object.assign(p, { x: -96.2, z: 0, facing: Math.PI, held: 'carrot' });
  expect(findTarget(w, 0), 'but not from the start of the jetty').toBeNull();
});

test('the end of the jetty is still a place to fish', () => {
  const { w, p } = village();
  Object.assign(p, { x: -96.2, z: -10.5, facing: Math.PI, held: 'rod' });
  expect(findTarget(w, 0)).toMatchObject({ kind: 'water' });
  Object.assign(p, { x: ISLAND_GATE.x - 12, z: 3, facing: -Math.PI / 2 });
  expect(findTarget(w, 0), 'and so is the shore of the island').toMatchObject({ kind: 'water' });
});

test('there is something to do at once: fruit, corals, clams, a chest, a parrot and a turtle', () => {
  const { w } = village();
  expect(w.wild.map((a) => a.kind).sort()).toEqual(['parrot', 'turtle']);
  expect(w.corals).toHaveLength(MAX_CORALS);
  expect(w.chests).toEqual(CHESTS.map(() => true));
  expect(w.palms).toEqual(ISLAND_PALMS.map(() => SHAKES));
  for (const { x, z } of [...w.corals, ...w.wild, ISLAND_ENTRANCE, REEF_ENTRANCE]) expect(free(w, x, z, 0.3), `${x}, ${z}`).toBe(true);
  for (const { x, z } of w.wild) expect(animalFree(w, x, z)).toBe(true);
});

test('whoever walks into the lagoon dives, and swims back up through the light', () => {
  const { w, p } = village();
  w.animals = [{ ...animal(1, 'capybara'), x: LAGOON.x, z: LAGOON.z + 6, follow: 0 }];
  Object.assign(p, { x: LAGOON.x, z: LAGOON.z + LAGOON.r + 1.2 });
  const events: GameEvent[] = [];
  for (let i = 0; i < 20; i++) events.push(...step(w, i < 12 ? [{ type: 'move', slot: 0, x: 0, z: -1 }] : []));
  expect(events.filter((e) => e.type === 'travelled')).toEqual([{ type: 'travelled', slot: 0, to: 'reef' }]);
  expect(regionOf(p.x)).toBe('reef');
  expect(regionOf(w.animals[0]!.x), 'a friend swims along').toBe('reef');
  for (let i = 0; i < 30_000; i++) step(w, []);
  expect(regionOf(p.x), 'there is no hurry under water').toBe('reef');
  Object.assign(p, { x: LIGHT.x, z: LIGHT.z - 1, facing: 0 });
  expect(findTarget(w, 0)).toEqual({ kind: 'gate', to: 'island' });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'island' });
  step(w, []);
  expect([regionOf(p.x), free(w, p.x, p.z, 0.4)]).toEqual(['island', true]);
});

test('an animal never stays behind under water', () => {
  const { w, p } = village();
  Object.assign(p, REEF_ENTRANCE);
  w.animals = [{ ...animal(1, 'bunny'), ...REEF_ENTRANCE, follow: 0 }];
  step(w, [{ type: 'leave', slot: 0 }]);
  step(w, []);
  expect(regionOf(w.animals[0]!.x)).toBe('island');
  expect(animalFree(w, w.animals[0]!.x, w.animals[0]!.z)).toBe(true);
});

test('corals are picked up by swimming over them, and grow again', () => {
  const { w, p } = village();
  const { x, z, id } = w.corals[0]!;
  Object.assign(p, { x, z });
  expect(step(w, [])).toContainEqual(expect.objectContaining({ type: 'found', slot: 0, id, first: true }));
  expect(w.found).toContain(id);
  w.corals = [];
  toMorning(w);
  expect(w.corals).toHaveLength(MAX_CORALS);
});

test('clams hold pearls and the chest holds things from the ship, once a day', () => {
  const { w } = village();
  CHESTS.forEach((chest, index) => {
    beside(w, chest, 1.4);
    expect(findTarget(w, 0)).toEqual({ kind: 'clam', index });
    const events = act(w);
    expect(events).toContainEqual(expect.objectContaining({ type: 'opened', slot: 0, chest: index }));
    const found = events.find((e) => e.type === 'found')!;
    expect(chest.kind === 'clam' ? ['pearl', 'blackPearl'] : ['oldCoin', 'compass', 'seaCrown']).toContain((found as { id: string }).id);
    expect(act(w).some((e) => e.type === 'opened')).toBe(false);
  });
  toMorning(w);
  expect(w.chests.every(Boolean)).toBe(true);
});

test('all eight things from the sea can be found', () => {
  const { w } = village();
  for (let day = 0; day < 80; day++) {
    for (const coral of [...w.corals]) {
      Object.assign(w.players[0]!, { x: coral.x, z: coral.z });
      step(w, []);
    }
    for (const chest of CHESTS) {
      beside(w, chest, 1.4);
      act(w);
    }
    toMorning(w);
  }
  for (const id of SEA_IDS) expect(w.found, id).toContain(id);
  expect(SEA_IDS).toHaveLength(8);
  expect(FIND_IDS).toHaveLength(56);
  expect(MUSEUM_PRESENTS.at(-1)).toEqual({ count: 56, hat: 'parrotHat' });
});

test('shaking a palm twice brings down two fruits, every day again', () => {
  const { w } = village();
  ISLAND_PALMS.forEach(({ fruit, ...at }, palm) => {
    const before = mine(w).basket[fruit].normal;
    beside(w, at, 1.3);
    expect(findTarget(w, 0)).toEqual({ kind: 'palm', index: palm });
    expect(act(w)).toContainEqual({ type: 'shaken', slot: 0, palm, ...at, fruit: null });
    expect(act(w)).toContainEqual({ type: 'shaken', slot: 0, palm, ...at, fruit });
    expect(mine(w).basket[fruit].normal).toBe(before + 2);
    expect(act(w).some((e) => e.type === 'shaken')).toBe(false);
  });
  expect(mine(w).basket.coconut.normal).toBeGreaterThan(0);
  expect(mine(w).basket.banana.normal).toBeGreaterThan(0);
  toMorning(w);
  expect(w.palms).toEqual(ISLAND_PALMS.map(() => SHAKES));
});

test('pineapple comes to the shop with the boat, and goes into the tropical cake', () => {
  const { w } = village(false);
  expect(shopItems(w)).not.toContain('pineapple');
  w.ideas.push('boat');
  expect(shopItems(w)).toContain('pineapple');
  mine(w).coins = 1000;
  step(w, [{ type: 'buy', slot: 0, item: 'pineapple' }]);
  expect(mine(w).seeds.pineapple).toBe(1);
  const { needs, sellPrice: price } = RECIPES.tropicalCake;
  expect(Object.keys(needs)).toEqual(expect.arrayContaining(['pineapple', 'coconut', 'banana']));
  const parts = Object.entries(needs).reduce((sum, [id, n]) => sum + sellPrice(id as 'wheat') * n, 0);
  expect(price).toBeGreaterThan(parts * 1.4);
  const hourly = ({ sellPrice: sell, seedPrice, dryHours }: (typeof CROPS)['carrot']) => (sell - seedPrice) / dryHours;
  expect(hourly(CROPS.pineapple)).toBeGreaterThan(hourly(CROPS.watermelon));
});

test('the parrot and the turtle are won over on three days', () => {
  for (const [kind, food] of [['parrot', 'coconut'], ['turtle', 'banana']] as const) {
    const { w } = village();
    mine(w).basket[food].normal = 3;
    for (let day = 1; day <= 3; day++) {
      const wild = w.wild.find((a) => a.kind === kind)!;
      beside(w, wild);
      const events = act(w);
      if (day < 3) expect(events).toContainEqual(expect.objectContaining({ type: 'wildFed', kind, trust: day }));
      else expect(events).toContainEqual(expect.objectContaining({ type: 'animalJoined', kind }));
      toMorning(w);
    }
    expect(w.animals).toMatchObject([{ kind }]);
    expect(mine(w).basket[food].normal).toBe(0);
    step(w, [{ type: 'returnAnimal', slot: 0, animal: 1 }]);
    expect(w.wild.find((a) => a.kind === kind)).toMatchObject({ known: [{}] });
  }
});

test('animals of a place come only when that place is open', () => {
  const { w } = village();
  toMorning(w);
  expect(w.wild.map((a) => a.kind).sort()).toEqual(['parrot', 'turtle']);
});

test('at home the parrot brings a flower to plant and the turtle a shell the children know', () => {
  const { w, p } = village();
  w.villagers = [];
  w.found = ['scallop'];
  w.animals = [animal(1, 'parrot'), { ...animal(2, 'turtle'), x: 5, goalX: 5 }];
  expect(ANIMALS.parrot.price + ANIMALS.turtle.price).toBe(0);
  toMorning(w);
  toMorning(w);
  expect(w.goods).toHaveLength(2);
  const [flower, shell] = w.goods;
  expect(['redFlower', 'yellowFlower', 'blueFlower']).toContain(flower!.id);
  expect([flower!.golden, shell!.id]).toEqual([false, 'scallop']);
  expect(SHELL_IDS).toContain(shell!.id);
  expect(readSave(file(w)).world.goods).toEqual(w.goods);
  Object.assign(p, { x: flower!.x, z: flower!.z });
  expect(step(w, [])).toContainEqual(expect.objectContaining({ type: 'collected', good: flower!.id }));
  expect(mine(w).flowerSeeds[flower!.id as 'redFlower']).toBe(1);
});

test('the island holds decorations and tame animals, but not in the lagoon, and nothing stands under water', () => {
  const { w } = village();
  expect(fits(w, 'bench', ISLAND_GATE.x - 6, 6, 0)).toBe(true);
  expect(fits(w, 'bench', LAGOON.x, LAGOON.z, 0)).toBe(false);
  expect(fits(w, 'bench', REEF_ENTRANCE.x, Math.round(REEF_ENTRANCE.z), 0)).toBe(false);
  expect(animalFree(w, LAGOON.x, LAGOON.z)).toBe(false);
});

test('nobody gets stuck on the island or in the reef', () => {
  const { w } = village();
  for (const start of [ISLAND_ENTRANCE, REEF_ENTRANCE]) {
    let at = { ...start };
    for (let i = 0; i < 4000; i++) {
      const angle = nextRandom(w) * Math.PI * 2;
      for (let j = 0; j < 8; j++) at = move(w, at.x, at.z, Math.sin(angle) * 0.2, Math.cos(angle) * 0.2, 0.4);
      expect(free(w, at.x, at.z, 0.4)).toBe(true);
      expect(regionOf(at.x)).toBe(regionOf(start.x));
    }
  }
});

test('older villages open with a closed island, everything of an open one is kept, and nonsense makes way', () => {
  const old = structuredClone(createWorld(1)) as unknown as Record<string, any>;
  for (const key of ['corals', 'chests', 'palms']) delete old[key];
  delete old.chest.seeds.pineapple;
  for (const id of [...SEA_IDS, 'pineapple', 'coconut', 'banana', 'tropicalCake']) delete old.chest.basket[id];
  const { world } = readSave(file(old as unknown as World));
  expect([world.corals, world.chests, world.palms, mine(world).seeds.pineapple, mine(world).basket.coconut]).toEqual([[], CHESTS.map(() => false), ISLAND_PALMS.map(() => 0), 0, { normal: 0, golden: 0 }]);
  const { w } = village();
  w.players = [];
  expect(readSave(file(w)).world).toEqual({ ...w, insects: [], deeds: { ...w.deeds, finds: 0 } });
  for (const bad of [{ corals: [{ id: 'perch', golden: false, x: 0, z: 0 }] }, { chests: [1, 2] }, { palms: [99] }]) {
    const [key, value] = Object.entries(bad)[0]!;
    const mended = readSave(file({ ...structuredClone(w), ...bad } as unknown as World)).world;
    expect(mended[key as 'corals']).not.toEqual(value);
    expect(mended.packs).toEqual(w.packs);
  }
});

test('two wild children on the island break nothing', { timeout: 60_000 }, () => {
  const { w } = village();
  Object.assign(w.players[0]!, ISLAND_ENTRANCE);
  Object.assign(w.players[1]!, REEF_ENTRANCE);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(nextRandom(w) * list.length)]!;
  const heading = [{ x: 0, z: 0 }, { x: 0, z: 0 }];
  for (let i = 0; i < 24_000; i++) {
    const commands: Command[] = ([0, 1] as Slot[]).flatMap((slot): Command[] => {
      if (nextRandom(w) < 0.05) heading[slot] = { x: pick([-1, 0, 1]), z: pick([-1, 0, 1]) };
      const roll = nextRandom(w);
      return [{ type: 'move', slot, ...heading[slot]! }, ...(roll < 0.08 ? [{ type: 'do' as const, slot }] : roll < 0.1 ? [{ type: 'cycle' as const, slot, dir: 1 as const }] : roll < 0.11 ? [{ type: 'hop' as const, slot }] : [])];
    });
    step(w, commands);
    if (i % 500 === 0) {
      for (const p of w.players) expect(free(w, p.x, p.z, 0.39), `${p.x}, ${p.z}`).toBe(true);
      readSave(file(w));
    }
  }
  expect(w.found.length).toBeGreaterThan(0);
});
