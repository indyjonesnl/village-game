import { expect, test } from 'vitest';
import { DECO_KINDS, DECORATIONS, SHOP_DECOS } from '../data/decorations';
import { PLACES, SPOTS, tileCenter } from '../data/layout';
import { readSave } from '../save/format';
import { canDecorate, decoSpot, seatPlace } from './decorations';
import { canFence } from './fences';
import { nextRandom } from './rng';
import { type Command, step } from './step';
import { findTarget } from './targeting';
import { allPacks } from './packs';
import { mine, testAvatar } from './testing';
import { DAY } from './time';
import type { DecoKind, Pack, Decoration, Slot, World } from './types';
import { createWorld } from './world';

const LAWN = { x: -2, z: 19 };

function village(held: DecoKind | null = null, stock = 1) {
  const w = createWorld(1);
  w.villagers = [];
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  const p = w.players[0]!;
  Object.assign(p, LAWN, { facing: 0 });
  if (held) {
    mine(w).decoBox[held] = stock;
    p.held = 'decoBox';
    p.deco = held;
  }
  return { w, p };
}
const put = (w: World, kind: DecoKind, gx: number, gz: number, turn = 0): Decoration => {
  const d: Decoration = { id: w.decorations.length + 1, kind, gx, gz, turn, color: 0 };
  w.decorations.push(d);
  return d;
};
const act = (w: World) => step(w, [{ type: 'do', slot: 0 }]);

test('the cart is open from the start; a bought piece is in hand at once', () => {
  const { w, p } = village();
  Object.assign(p, { x: PLACES.decoCart.x, z: PLACES.decoCart.z + 0.7, facing: Math.PI });
  expect(act(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'decoCart' });
  mine(w).coins = 35;
  const { price } = DECORATIONS.bench;
  expect(step(w, [{ type: 'buyDeco', slot: 0, kind: 'bench' }])).toContainEqual({ type: 'decoBought', slot: 0, kind: 'bench' });
  expect([mine(w).coins, mine(w).decoBox.bench, p.held, p.deco]).toEqual([35 - price, 1, 'decoBox', 'bench']);
  expect(step(w, [{ type: 'buyDeco', slot: 0, kind: 'fountain' }]), 'too expensive').toEqual([]);
  step(w, [{ type: 'returnDeco', slot: 0, kind: 'bench' }]);
  expect([mine(w).coins, mine(w).decoBox.bench, p.held]).toEqual([35, 0, 'carrot']);
});

test('presents cannot be bought or given back', () => {
  const { w } = village();
  mine(w).coins = 9999;
  mine(w).decoBox.gnome = 1;
  expect(step(w, [{ type: 'buyDeco', slot: 0, kind: 'gnome' }, { type: 'returnDeco', slot: 0, kind: 'gnome' }])).toEqual([]);
  expect([mine(w).coins, mine(w).decoBox.gnome]).toEqual([9999, 1]);
});

test('do places the piece facing the child; its card takes it back into the hand', () => {
  const { w, p } = village('bench');
  p.decoColor = 3;
  expect(act(w)).toContainEqual({ type: 'decoPlaced', slot: 0, deco: 1, kind: 'bench', x: -2, z: 20 });
  expect(w.decorations).toEqual([{ id: 1, kind: 'bench', gx: -2, gz: 20, turn: 2, color: 3, by: 'a' }]);
  expect(mine(w).decoBox.bench).toBe(0);
  expect(findTarget(w, 0)).toEqual({ kind: 'deco', id: 1, action: 'card' });
  expect(act(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'deco', deco: 1 });
  step(w, [{ type: 'paintDeco', slot: 0, deco: 1, color: 5 }]);
  expect(w.decorations[0]!.color).toBe(5);
  expect(step(w, [{ type: 'takeDeco', slot: 0, deco: 1 }])).toContainEqual({ type: 'decoTaken', slot: 0, kind: 'bench', x: -2, z: 20 });
  expect([w.decorations.length, mine(w).decoBox.bench, p.deco, p.decoColor]).toEqual([0, 1, 'bench', 5]);
});

test('without a chosen piece do opens the box, and changing hands forgets the choice', () => {
  const { w, p } = village('bush', 2);
  step(w, [{ type: 'cycle', slot: 0, dir: 1 }, { type: 'cycle', slot: 0, dir: -1 }]);
  expect([p.held, p.deco]).toEqual(['decoBox', null]);
  expect(act(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'decoBox' });
  step(w, [{ type: 'chooseDeco', slot: 0, kind: 'bush' }]);
  expect(p.deco).toBe('bush');
  step(w, [{ type: 'chooseDeco', slot: 0, kind: 'fountain' }]);
  expect(p.deco, 'not in the box').toBe('bush');
});

test('with the box in hand a child can still harvest, greet and pet', () => {
  const { w, p } = village('bush');
  p.deco = null;
  w.tiles[0]!.crop = { id: 'carrot', growth: 1e6, wetGrowth: 0 };
  const { x, z } = tileCenter(w.tiles[0]!);
  Object.assign(p, { x, z });
  expect(findTarget(w, 0)).toEqual({ kind: 'tile', index: 0, action: 'harvest' });
  p.deco = 'bush';
  expect(findTarget(w, 0), 'nothing can be placed here').toEqual({ kind: 'tile', index: 0, action: 'harvest' });
  Object.assign(p, LAWN, { facing: 0, deco: null });
  w.villagers = [{ id: 'child', x: LAWN.x, z: LAWN.z + 1, facing: 0, spot: 5, waitTicks: 99, seat: null, chat: 0, guest: 0, visit: null }];
  expect(findTarget(w, 0)).toEqual({ kind: 'villager', id: 'child' });
  p.deco = 'bush';
  expect(findTarget(w, 0), 'a chosen piece goes first').toMatchObject({ kind: 'placeDeco' });
});

test('pieces fit on open grass only, never through each other or a fence', () => {
  const { w } = village();
  for (const kind of DECO_KINDS.filter((k) => DECORATIONS[k].layer !== 'wall')) {
    expect(canDecorate(w, kind, LAWN.x, LAWN.z, 0), kind).toBe(true);
    for (const { x, z } of SPOTS) expect(canDecorate(w, kind, Math.round(x), Math.round(z), 0), `${kind} on a path`).toBe(false);
  }
  put(w, 'fountain', LAWN.x, LAWN.z);
  expect(canDecorate(w, 'bush', LAWN.x + 1, LAWN.z, 0)).toBe(false);
  expect(canDecorate(w, 'bush', LAWN.x + 2, LAWN.z, 0)).toBe(true);
  expect(canFence(w, LAWN.x + 1, LAWN.z)).toBe(false);
  w.fences.push({ gx: LAWN.x + 2, gz: LAWN.z });
  expect(canDecorate(w, 'bush', LAWN.x + 2, LAWN.z, 0)).toBe(false);
});

test('the preview never overlaps the child', () => {
  const { p } = village();
  for (const kind of DECO_KINDS) {
    const { gx, gz } = decoSpot(p, kind);
    expect(Math.hypot(gx - p.x, gz - p.z), kind).toBeGreaterThan(0.9);
  }
});

test('solid pieces stop a child, but pushing on hops over: nobody is locked in', () => {
  const { w, p } = village();
  put(w, 'fountain', -2, 21);
  for (let i = 0; i < 7; i++) step(w, [{ type: 'move', slot: 0, x: 0, z: 1 }]);
  expect(p.z).toBeLessThan(19.7);
  for (let i = 0; i < 12; i++) step(w, [{ type: 'move', slot: 0, x: 0, z: 1 }]);
  expect(p.z).toBeGreaterThan(20);
  for (let i = 0; i < 20; i++) step(w, [{ type: 'move', slot: 0, x: 0, z: 1 }]);
  expect(p.z).toBeGreaterThan(22);
});

test('children sit down on benches and swings, two on a bench, and walk off again', () => {
  const { w, p } = village();
  step(w, [{ type: 'join', slot: 1, avatar: testAvatar('b') }]);
  const q = w.players[1]!;
  const bench = put(w, 'bench', -2, 17);
  Object.assign(p, { x: -2.3, z: 18.1, facing: Math.PI });
  Object.assign(q, { x: -1.7, z: 18.1, facing: Math.PI });
  expect(findTarget(w, 0)).toEqual({ kind: 'deco', id: 1, action: 'sit' });
  expect(step(w, [{ type: 'do', slot: 0 }, { type: 'do', slot: 1 }])).toContainEqual({ type: 'satDown', slot: 0 });
  expect([p.seat!.spot, q.seat!.spot].sort()).toEqual([0, 1]);
  expect(p).toMatchObject(seatPlace(w, p.seat!)!);
  step(w, [{ type: 'move', slot: 0, x: 0, z: 1 }]);
  expect(p.seat).toBeNull();
  w.decorations = w.decorations.filter((d) => d !== bench);
  step(w, []);
  expect(q.seat, 'the bench is gone').toBeNull();
});

test('hearts count different kinds, never go down, and bring presents', () => {
  const { w } = village();
  const events = SHOP_DECOS.flatMap((kind, i) => {
    w.players[0]!.held = 'decoBox';
    w.decorations = [];
    mine(w).decoBox[kind] = 2;
    w.players[0]!.deco = kind;
    const wall = DECORATIONS[kind].layer === 'wall';
    Object.assign(w.players[0]!, wall ? { x: 100, z: 0, facing: Math.PI } : { ...LAWN, facing: 0 }, { hopTicks: 0 });
    const first = act(w);
    expect(first, kind).toContainEqual({ type: 'cosier', kind, hearts: i + 1 });
    w.decorations = [];
    w.players[0]!.deco = kind;
    w.players[0]!.held = 'decoBox';
    expect(act(w).some((e) => e.type === 'cosier'), 'only the first counts').toBe(false);
    return first;
  });
  expect(w.cosy).toHaveLength(33);
  expect(events.filter((e) => e.type === 'gift' || e.type === 'giftPiece')).toEqual([
    { type: 'gift', hat: 'rainbowHat' }, { type: 'giftPiece', kind: 'gnome' }, { type: 'gift', hat: 'butterflyHat' }, { type: 'giftPiece', kind: 'goldenCapybara' },
    { type: 'gift', hat: 'nightCap' }, { type: 'giftPiece', kind: 'moonLamp' }, { type: 'gift', hat: 'houseHat' },
  ]);
  expect([mine(w).decoBox.gnome, mine(w).decoBox.goldenCapybara]).toEqual([1, 1]);
});

test('villagers use a bench near their path, and nobody walks through things to get there', () => {
  const w = createWorld(3);
  put(w, 'bench', 3, 16);
  let sat = 0;
  for (let i = 0; i < 6 * DAY; i++) {
    step(w, []);
    for (const v of w.villagers) {
      const at = v.seat && seatPlace(w, v.seat);
      if (at && at.x === v.x && at.z === v.z) sat++;
    }
    const seats = w.villagers.flatMap((v) => (v.seat ? [`${v.seat.id}.${v.seat.spot}`] : []));
    expect(new Set(seats).size).toBe(seats.length);
  }
  expect(sat).toBeGreaterThan(200);
});

test('animals like to be near a trough', () => {
  const near = (trough: boolean) => {
    const { w, p } = village();
    Object.assign(p, { x: 15, z: 20 });
    if (trough) put(w, 'trough', -6, 20);
    w.animals = [{ id: 1, kind: 'chicken', name: 'Pip', color: 0, x: -2, z: 20, facing: 0, goalX: -2, goalZ: 20, waitTicks: 0, follow: null, petted: false, fed: 0, days: 0 }];
    let count = 0;
    for (let i = 0; i < 2 * DAY; i++) {
      step(w, []);
      if (Math.hypot(w.animals[0]!.x + 6, w.animals[0]!.z - 20) < 2.2) count++;
    }
    return count;
  };
  expect(near(true)).toBeGreaterThan(near(false) + DAY / 4);
});

test('saves: old villages have an empty box, and things that no longer fit go back into it', () => {
  const file = (world: World) => ({ format: 'village-game', version: 2, savedAt: 1, picture: '', world });
  const old = structuredClone(createWorld(1)) as any;
  for (const key of ['decorations', 'cosy']) delete old[key];
  delete old.chest.decoBox;
  for (const v of old.villagers) delete v.seat;
  expect(readSave(file(old)).world).toMatchObject({ decorations: [], cosy: [], chest: { decoBox: { bench: 0 } } });
  const { w } = village();
  put(w, 'bench', -2, 20);
  put(w, 'bush', Math.round(PLACES.decoCart.x), Math.round(PLACES.decoCart.z));
  w.fences.push({ gx: -5, gz: 20 }, { gx: Math.round(PLACES.decoCart.x), gz: Math.round(PLACES.decoCart.z) });
  const { world } = readSave(file(w));
  expect(world.decorations.map((d) => d.kind)).toEqual(['bench']);
  expect(mine(world).decoBox.bush).toBe(1);
  expect([world.fences, mine(world).fencePieces]).toEqual([[{ gx: -5, gz: 20 }], 1]);
  w.decorations[0]!.kind = 'castle' as DecoKind;
  expect(() => readSave(file(w))).toThrow();
});

test('two wild decorators break nothing', { timeout: 60_000 }, () => {
  for (let seed = 1; seed <= 4; seed++) {
    const w = createWorld(seed);
    const dice = createWorld(seed + 900);
    const roll = (n: number) => Math.floor(nextRandom(dice) * n);
    step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
    for (const pack of allPacks(w)) pack.coins = 1000;
    const heading = [0, 0];
    const all = (count: (pack: Pack) => number) => allPacks(w).reduce((sum, pack) => sum + count(pack), 0);
    const worth = () => all((pack) => pack.coins) + SHOP_DECOS.reduce((sum, k) => sum + DECORATIONS[k].price * (all((pack) => pack.decoBox[k]) + w.decorations.filter((d) => d.kind === k).length), 0);
    for (let i = 0; i < 12_000; i++) {
      const commands: Command[] = [];
      for (const slot of [0, 1] as Slot[]) {
        if (roll(30) === 0) heading[slot] = nextRandom(dice) * 7;
        const kind = DECO_KINDS[roll(DECO_KINDS.length)]!;
        if (roll(3)) commands.push({ type: 'move', slot, x: Math.sin(heading[slot]!), z: Math.cos(heading[slot]!) });
        const all: Command[] = [
          { type: 'do', slot }, { type: 'do', slot }, { type: 'chooseDeco', slot, kind }, { type: 'buyDeco', slot, kind }, { type: 'returnDeco', slot, kind },
          { type: 'takeDeco', slot, deco: roll(40) }, { type: 'paintDeco', slot, deco: roll(40), color: roll(6) }, { type: 'cycle', slot, dir: 1 }, { type: 'hop', slot },
        ];
        if (roll(4) === 0) commands.push(all[roll(all.length)]!);
      }
      step(w, commands);
      if (w.deeds.harvest === 0 && worth() !== 3000) throw new Error(`coins got lost at ${i}: ${worth()}`);
      if (allPacks(w).some((pack) => Object.values(pack.decoBox).some((n) => n < 0))) throw new Error('less than nothing in the box');
      if (i % 3000 === 0) expect(readSave({ format: 'village-game', version: 2, savedAt: i, picture: '', world: w }).world.decorations).toEqual(w.decorations);
    }
    expect(w.decorations.length).toBeGreaterThan(0);
  }
});
