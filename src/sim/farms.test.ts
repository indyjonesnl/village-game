import { expect, test } from 'vitest';
import { FARM_PRICES, plotX } from '../data/farms';
import { PLACES, tileCenter } from '../data/layout';
import { readSave } from '../save/format';
import oldVillage from '../save/village-v1.json';
import { animalFree } from './animals';
import { canDecorate } from './decorations';
import { farmDoor, farmOf, isFarmTile } from './farms';
import { canFence } from './fences';
import { free, isIndoors, roomOpen } from './house';
import { packOf } from './packs';
import { regionOf } from './regions';
import { step } from './step';
import { findTarget } from './targeting';
import { testAvatar } from './testing';
import { HOUR } from './time';
import type { Slot, World } from './types';
import { createWorld, fieldFor } from './world';

function village(): World {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
  w.villagers = [];
  return w;
}
const pack = (w: World, slot: Slot) => packOf(w, w.players[slot]!);
const doIt = (w: World, slot: Slot) => step(w, [{ type: 'do', slot }]);
const file = (world: World, version = 3) => ({ format: 'village-game', version, savedAt: 1, picture: '', world: JSON.parse(JSON.stringify(world)) });
/** Stands on the first tile of somebody's own field. */
function onField(w: World, slot: Slot, farm: number): number {
  const index = w.tiles.findIndex((t) => isFarmTile(t) && tileCenter(t).x > plotX(farm) && tileCenter(t).x < plotX(farm + 1));
  Object.assign(w.players[slot]!, tileCenter(w.tiles[index]!));
  return index;
}
function goHome(w: World, slot: Slot) {
  Object.assign(w.players[slot]!, { x: PLACES.farmGate.x - 1, z: PLACES.farmGate.z, facing: Math.PI / 2 });
  return doIt(w, slot);
}

test('every character has a farm with a field of twelve tiles, and the village keeps its own', () => {
  const w = village();
  expect(w.farms.map((f) => f.owner)).toEqual(['a', 'b']);
  expect(w.tiles.filter(isFarmTile)).toHaveLength(24);
  expect(w.tiles.filter((t) => !isFarmTile(t))).toHaveLength(12);
});

test('the gate brings each child to their own farm, and back', () => {
  const w = village();
  for (const slot of [0, 1] as const) {
    expect(goHome(w, slot)).toContainEqual({ type: 'travelled', slot, to: 'farms' });
    const p = w.players[slot]!;
    expect(regionOf(p.x)).toBe('farms');
    expect(farmOf(w, p.x)?.owner).toBe(p.avatarId);
    expect(free(w, p.x, p.z, 0.4)).toBe(true);
    p.facing = 0;
    expect(findTarget(w, slot)).toEqual({ kind: 'gate', to: 'village' });
    doIt(w, slot);
    expect(regionOf(p.x)).toBe('village');
    expect(free(w, p.x, p.z, 0.4)).toBe(true);
  }
});

test('what grows on a farm is for its owner, whoever planted it', () => {
  const w = village();
  w.players[1]!.held = 'carrot';
  const index = onField(w, 1, 0);
  doIt(w, 1);
  expect(w.tiles[index]!.crop!.by).toBe('a');
  w.tiles[index]!.crop!.growth = 1e6;
  const { coins } = pack(w, 1);
  doIt(w, 1);
  expect(pack(w, 0).basket.carrot.normal + pack(w, 0).basket.carrot.golden).toBeGreaterThan(0);
  expect(pack(w, 1).coins).toBe(coins + 2);
});

test('a piece put down on a friend\'s farm still belongs to whoever bought it', () => {
  const w = village();
  pack(w, 1).fencePieces = 1;
  Object.assign(w.players[1]!, { x: plotX(0) + 2, z: 2, facing: 0, held: 'fence' });
  doIt(w, 1);
  expect(w.fences).toEqual([expect.objectContaining({ by: 'b' })]);
});

test('everybody can walk from the lane to each door and through the little gates', () => {
  const w = village();
  const seen = new Set<string>();
  const queue: [number, number][] = [[plotX(0) + 6, 10]];
  for (let at = queue.pop(); at; at = queue.pop()) {
    const [x, z] = at;
    if (seen.has(`${x},${z}`) || regionOf(x) !== 'farms' || !free(w, x, z, 0.4)) continue;
    seen.add(`${x},${z}`);
    queue.push([x + 0.5, z], [x - 0.5, z], [x, z + 0.5], [x, z - 0.5]);
  }
  for (const plot of [0, 1, 2, 3]) expect(seen.has(`${plotX(plot) + 6},-5`), `door ${plot}`).toBe(true);
  // Also without going back to the lane.
  for (const plot of [1, 2, 3]) expect(free(w, plotX(plot), 4, 0.4), `gate ${plot}`).toBe(true);
});

test('a farmhouse has its own bed, wardrobe and way out', () => {
  const w = village();
  const p = w.players[1]!;
  Object.assign(p, { ...farmDoor(1), z: farmDoor(1).z + 1, facing: Math.PI });
  expect(findTarget(w, 1)).toEqual({ kind: 'farmDoor', farm: 1 });
  expect(doIt(w, 1)).toContainEqual({ type: 'wentIn', slot: 1 });
  expect([isIndoors(p.x), farmOf(w, p.x)?.owner]).toEqual([true, 'b']);
  expect(free(w, p.x, p.z, 0.4)).toBe(true);
  p.facing = 0;
  expect(findTarget(w, 1)).toEqual({ kind: 'doormat' });
  const middle = p.x;
  Object.assign(p, { x: middle - 2.2, z: -1.2, facing: -Math.PI / 2 });
  expect(findTarget(w, 1)).toEqual({ kind: 'bed' });
  doIt(w, 1);
  expect(p.inBed).toBe(true);
  expect(Math.abs(p.bedAt!.x - p.x)).toBeLessThan(2);
  Object.assign(p, { inBed: false, x: middle, z: 2, facing: 0 });
  doIt(w, 1);
  expect(farmOf(w, p.x)?.owner).toBe('b');
  expect(regionOf(p.x)).toBe('farms');
});

test('wallpaper on a farm changes that house only', () => {
  const w = village();
  pack(w, 0).coins = 100;
  expect(step(w, [{ type: 'restyle', slot: 0, room: 3, part: 'wall', style: 1 }])).toContainEqual(expect.objectContaining({ type: 'restyled' }));
  expect([w.home.rooms[0]!.wall, w.farms[0]!.rooms[0]!.wall, w.farms[1]!.rooms[0]!.wall]).toEqual([0, 1, 0]);
});

test('field and house grow with the coins of their owner', () => {
  const w = village();
  pack(w, 0).coins = 2000;
  expect([3, 4, 5].map((room) => roomOpen(w, room))).toEqual([true, false, false]);
  for (const part of ['field', 'field', 'house', 'house'] as const) expect(step(w, [{ type: 'growFarm', slot: 0, part }])).toContainEqual(expect.objectContaining({ type: 'farmGrown', part }));
  expect(step(w, [{ type: 'growFarm', slot: 0, part: 'field' }]), 'largest already').toEqual([]);
  expect(w.tiles.filter(isFarmTile)).toHaveLength(36 + 12);
  expect([3, 4, 5, 6, 7].map((room) => roomOpen(w, room))).toEqual([true, true, true, true, false]);
  expect(pack(w, 0).coins).toBe(2000 - [...FARM_PRICES.field, ...FARM_PRICES.house].reduce((a, b) => a + b, 0));
  expect(step(w, [{ type: 'growFarm', slot: 1, part: 'field' }]), 'no coins').toEqual([]);
});

test('painting is free, and only for your own farm', () => {
  const w = village();
  const { coins } = pack(w, 0);
  step(w, [{ type: 'paintFarm', slot: 0, part: 'roof', color: 4 }]);
  expect([w.farms[0]!.paint.roof, w.farms[1]!.paint.roof, pack(w, 0).coins]).toEqual([4, null, coins]);
  step(w, [{ type: 'paintFarm', slot: 0, part: 'roof', color: 99 }]);
  expect(w.farms[0]!.paint.roof).toBe(4);
  step(w, [{ type: 'paintFarm', slot: 0, part: 'roof', color: null }]);
  expect(w.farms[0]!.paint.roof).toBeNull();
});

test('the board is for the owner', () => {
  const w = village();
  const beside = { x: plotX(0) + 9.6, z: -4.2, facing: Math.PI };
  Object.assign(w.players[0]!, beside);
  expect(doIt(w, 0)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'farm' });
  Object.assign(w.players[0]!, { x: 0, z: 0 });
  Object.assign(w.players[1]!, beside);
  expect(findTarget(w, 1)?.kind).not.toBe('farmBoard');
});

test('fences, furniture and animals find room on a farm, but not on its paths or field', () => {
  const w = village();
  const x = plotX(0);
  expect(canFence(w, x + 2, 2)).toBe(true);
  expect(canFence(w, x + 6, 2), 'path').toBe(false);
  expect(canFence(w, x + 15, -4), 'field').toBe(false);
  expect(canFence(w, x + 20, 1), 'where the field may still grow').toBe(false);
  expect(canFence(w, x + 6, 10), 'lane').toBe(false);
  expect(canFence(w, x + 24, 4), 'little gate').toBe(false);
  expect(animalFree(w, x + 2, 2)).toBe(true);
  const inside = 660;
  expect(canDecorate(w, 'chair', inside, 0, 0)).toBe(true);
  expect(canDecorate(w, 'chair', inside - 8, 0, 0), 'a room that is still closed').toBe(false);
});

test('farms come back whole, and older villages get them', () => {
  const w = village();
  pack(w, 0).coins = 2000;
  step(w, [{ type: 'growFarm', slot: 0, part: 'field' }, { type: 'growFarm', slot: 0, part: 'house' }, { type: 'paintFarm', slot: 0, part: 'fence', color: 2 }]);
  const index = onField(w, 1, 1);
  doIt(w, 1);
  const back = readSave(file(w)).world;
  expect(back.farms).toEqual(w.farms);
  expect(back.tiles).toEqual(expect.arrayContaining(w.tiles));
  expect(w.tiles[index]!.crop).not.toBeNull();

  const old = file(w, 2);
  delete old.world.farms;
  old.world.tiles = fieldFor([]);
  const { world } = readSave(old);
  expect(world.farms.map((f) => f.owner)).toEqual(['a', 'b']);
  expect(world.tiles).toHaveLength(12 + 24);
  const first = readSave(structuredClone(oldVillage)).world;
  expect(first.farms).toHaveLength(2);
  expect(first.chest.coins).toBe(1264);
});

test('buying a larger village field leaves the farms alone', () => {
  const w = village();
  onField(w, 0, 0);
  doIt(w, 0);
  w.ideas = ['sunflower'];
  w.deeds.harvest = 99;
  pack(w, 0).coins = 500;
  for (let i = 0; i < 20; i++) step(w, [{ type: 'payIdea', slot: 0, id: 'bigField' }]);
  const back = readSave(file(w)).world;
  expect(back.tiles.filter(isFarmTile).filter((t) => t.crop)).toHaveLength(1);
  expect(back.tiles.filter((t) => !isFarmTile(t))).toHaveLength(24);
});

test('two wild children on the farms break nothing', { timeout: 60_000 }, () => {
  const w = village();
  w.ideas.push('sunflower', 'strawberry');
  for (const slot of [0, 1] as const) {
    goHome(w, slot);
    Object.assign(pack(w, slot), { coins: 5000, fencePieces: 40 });
    pack(w, slot).decoBox.bench = 5;
    pack(w, slot).flowerSeeds.redFlower = 10;
  }
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const seen = new Set<string>();
  for (let i = 0; i < 12_000; i++) {
    const slot = (random() < 0.5 ? 0 : 1) as Slot;
    const p = w.players[slot]!;
    const angle = random() * Math.PI * 2;
    if (random() < 0.03) step(w, [{ type: 'growFarm', slot, part: random() < 0.5 ? 'field' : 'house' }]);
    if (random() < 0.1) step(w, [{ type: 'cycle', slot, dir: 1 }]);
    for (let j = 0; j < 6; j++) step(w, [{ type: 'move', slot, x: Math.sin(angle), z: Math.cos(angle) }]);
    doIt(w, slot);
    seen.add(regionOf(p.x));
    if (regionOf(p.x) === 'village' && !p.inBed) goHome(w, slot);
    if (!p.inBed && !p.seat && p.hopTicks === 0) expect(free(w, p.x, p.z, 0.35), `${p.x},${p.z}`).toBe(true);
  }
  expect(seen).toContain('farmhouse');
  const saved = structuredClone(w);
  const { world } = readSave(file(w));
  expect(world.farms).toEqual(saved.farms);
  expect(world.fences).toHaveLength(saved.fences.length);
  expect(world.decorations).toHaveLength(saved.decorations.length);
  expect(world.flowers).toHaveLength(saved.flowers.length);
  expect(world.tiles.filter((t) => t.crop)).toHaveLength(saved.tiles.filter((t) => t.crop).length);
});

test('a butterfly also finds its flower on a farm, while a child waits there', () => {
  const w = village();
  w.ideas.push('forestPath');
  w.clock = 9 * HOUR;
  w.flowers = [{ kind: 'orangeFlower', gx: plotX(0) + 2, gz: 1, bloom: true, wet: false, tries: 0 }];
  Object.assign(w.players[0]!, { x: plotX(0) + 2, z: 2.5, held: 'net' });
  let nearest = Infinity;
  for (let i = 0; i < 2400; i++) {
    step(w, []);
    const monarch = w.insects.find((n) => n.kind === 'monarch');
    if (monarch) nearest = Math.min(nearest, Math.hypot(monarch.x - plotX(0) - 2, monarch.z - 1));
  }
  expect(nearest).toBeLessThan(0.6);
});
