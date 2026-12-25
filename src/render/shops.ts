import * as THREE from 'three';
import { BAKE_IDS, MAX_OVENS } from '../data/bakery';
import { CROP_IDS } from '../data/crops';
import { BASIC_FLOWERS } from '../data/flowers';
import { ANVIL, BACK, BAKE_SEATS, BAKE_TABLES, BARGAIN_STAND, BUCKET_TABLES, COUNTER_DEPTH, COUNTERS, FRONT, FURNACE, HELPER_STANDS, INTERIORS, OVEN, SEED_TABLES, type ShopId } from '../data/interiors';
import { knowsFlower } from '../sim/flowers';
import { regionOf } from '../sim/regions';
import type { FlowerId, World } from '../sim/types';
import type { IconName } from '../ui/icons';
import { type Add, adder, doormat, Pictures, shell, STOOL } from './interiors';
import { ball, block, cone, pill, ring, Shaper, star, tube } from './shaper';

const WOOD = '#c98a4b';
const DARK_WOOD = '#a86f3f';
const LIGHT_WOOD = '#dba768';
const TOP = 0.88;
const ROOMS: Record<ShopId, { wall: string; floor: string; trim: string }> = {
  shop: { wall: '#d8efe6', floor: '#d3a06a', trim: '#2a9d8f' },
  bakery: { wall: '#ffe9c9', floor: '#c98f5e', trim: '#e8a24a' },
  flowerShop: { wall: '#ffe4ec', floor: '#d9c3a0', trim: '#5aa845' },
  workshop: { wall: '#bcc6d0', floor: '#a08a78', trim: '#c65f3a' },
};

/** Floorboards, a coloured band on the wall, the counter and the way out. */
function room(add: Add, place: ShopId): void {
  const { x0, x1, mat } = INTERIORS[place];
  const { wall, floor, trim } = ROOMS[place];
  const [w, middle] = [x1 - x0, (x0 + x1) / 2];
  shell(add, x0, x1, wall, floor, { left: false, right: false });
  for (let i = 1; i < 8; i++) add(block(w, 0.004, 0.03), '#a87b4f', [middle, 0.003, BACK + (i * (FRONT - BACK)) / 8]);
  add(block(w, 0.1, 0.04), trim, [middle, 1.05, BACK + 0.02]);
  const counter = COUNTERS[place];
  add(block(counter.w, TOP - 0.06, COUNTER_DEPTH), WOOD, [counter.x, (TOP - 0.06) / 2, counter.z]);
  add(block(counter.w + 0.14, 0.08, COUNTER_DEPTH + 0.14), DARK_WOOD, [counter.x, TOP - 0.02, counter.z]);
  add(block(counter.w - 0.2, 0.4, 0.03), trim, [counter.x, 0.42, counter.z + COUNTER_DEPTH / 2 + 0.01]);
  doormat(add, mat);
}

function table(add: Add, x: number, z: number, w: number, d: number, high: number, top = LIGHT_WOOD): void {
  add(block(w, 0.07, d), top, [x, high, z]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(block(0.08, high, 0.08), WOOD, [x + sx * (w / 2 - 0.08), high / 2, z + sz * (d / 2 - 0.08)]);
}

/** One room of a shop, with the pictures that change in it. */
abstract class ShopView {
  readonly group = new THREE.Group();
  protected readonly pictures: Pictures;

  constructor(private readonly place: ShopId, names: IconName[]) {
    const s = new Shaper<'room'>();
    const add = adder(s, 'room');
    room(add, place);
    this.furnish(add);
    this.pictures = new Pictures(names);
    this.group.add(s.mesh('room'), this.pictures.mesh);
  }

  protected abstract furnish(add: Add): void;
  protected abstract show(world: World, time: number): void;

  update(world: World, time: number): void {
    if (!world.players.some((player) => regionOf(player.x) === this.place)) return;
    this.show(world, time);
    this.pictures.done();
  }
}

// --- Seeds ---------------------------------------------------------------------

const PACKETS = ['#f58220', '#ffd02e', '#e63946', '#5fb548', '#ff8fab', '#7b5ea7'];

class SeedShopView extends ShopView {
  constructor() {
    super('shop', [...CROP_IDS, 'star']);
  }

  protected furnish(add: Add): void {
    const { x } = COUNTERS.shop;
    for (const y of [1.45, 2]) {
      add(block(3.6, 0.05, 0.24), DARK_WOOD, [x, y, BACK + 0.14]);
      for (let i = 0; i < 11; i++) {
        add(block(0.22, 0.32, 0.06), PACKETS[(i + (y > 1.6 ? 2 : 0)) % PACKETS.length]!, [x - 1.6 + i * 0.32, y + 0.19, BACK + 0.15], [-0.08, 0, 0]);
        add(ball(0.05, 8), '#fff8ea', [x - 1.6 + i * 0.32, y + 0.19, BACK + 0.19], undefined, [1, 1, 0.3]);
      }
    }
    // Scales, and a coin as large as the one on the roof.
    add(tube(0.14, 0.18, 0.1, 12), '#e4572e', [x + 0.85, TOP + 0.06, COUNTERS.shop.z]);
    add(tube(0.2, 0.12, 0.06, 14), '#d5dde5', [x + 0.85, TOP + 0.15, COUNTERS.shop.z]);
    add(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 24), '#ffc93c', [257.6, 1.95, BACK + 0.06], [Math.PI / 2, 0, 0]);
    add(star(0.2), '#fff3b0', [257.6, 1.95, BACK + 0.12]);
    const { x: sx, z: sz } = BARGAIN_STAND;
    add(tube(0.42, 0.46, 0.5, 18), '#e63946', [sx, 0.25, sz]);
    add(tube(0.47, 0.47, 0.06, 18), '#ffc93c', [sx, 0.52, sz]);
    for (const { x: tx, z } of SEED_TABLES) {
      table(add, tx, z, 2.1, 0.8, 0.5);
      for (let i = 0; i < 3; i++) {
        const cx = tx - 0.68 + i * 0.68;
        add(block(0.58, 0.16, 0.56), DARK_WOOD, [cx, 0.6, z]);
        const color = ['#f58220', '#e63946', '#8ed17a', '#ffd02e', '#e4572e', '#5fb548'][i + (tx > 253 ? 3 : 0)]!;
        for (let j = 0; j < 6; j++) add(ball(0.11, 8), color, [cx - 0.17 + (j % 3) * 0.17, 0.72, z - 0.1 + Math.floor(j / 3) * 0.2]);
      }
    }
    for (const at of [250.5, 258.5]) add(pill(0.24, 0.3), '#d9b98a', [at, 0.36, -1.9]);
  }

  protected show(world: World, time: number): void {
    CROP_IDS.forEach((id, i) => {
      if (world.bargain.item === id) this.pictures.put(i, BARGAIN_STAND.x, 1.05 + Math.sin(time * 2) * 0.05, BARGAIN_STAND.z, 0.72, 0.72, 1);
      else this.pictures.hide(i);
    });
    const spin = 0.34 + Math.sin(time * 3) * 0.04;
    if (world.bargain.item) this.pictures.put(CROP_IDS.length, BARGAIN_STAND.x + 0.38, 1.42, BARGAIN_STAND.z + 0.12, spin, spin, 1);
    else this.pictures.hide(CROP_IDS.length);
  }
}

// --- Bread and cake --------------------------------------------------------------

const MOUTHS = [-1, 0, 1].map((side) => OVEN.x + side);

class BakeryView extends ShopView {
  constructor() {
    super('bakery', Array.from({ length: MAX_OVENS }, () => BAKE_IDS).flat());
  }

  protected furnish(add: Add): void {
    const front = OVEN.z + OVEN.d / 2;
    add(block(OVEN.w, 1.6, OVEN.d), '#c96f4a', [OVEN.x, 0.8, OVEN.z]);
    add(block(OVEN.w + 0.12, 0.1, OVEN.d + 0.1), '#a3563a', [OVEN.x, 1.62, OVEN.z]);
    add(block(0.8, 1.1, 0.6), '#b5653a', [OVEN.x, 2.2, OVEN.z - 0.2]);
    for (let i = 0; i < 20; i++) add(block(0.3, 0.12, 0.03), i % 3 ? '#b5613f' : '#d98a63', [OVEN.x - 1.4 + ((i * 0.77) % 2.8), 0.12 + (i % 2) * 1.34, front + 0.005]);
    for (const x of MOUTHS) {
      add(block(0.78, 0.76, 0.04), '#5b3a22', [x, 0.86, front + 0.01]);
      add(block(0.66, 0.62, 0.03), '#ff9f45', [x, 0.86, front + 0.03]);
      add(block(0.66, 0.16, 0.03), '#ffd36b', [x, 0.62, front + 0.04]);
      add(block(0.86, 0.06, 0.16), '#8d97a3', [x, 0.46, front + 0.08]);
    }
    const { x } = COUNTERS.bakery;
    add(block(3.4, 0.05, 0.24), DARK_WOOD, [x, 1.5, BACK + 0.14]);
    for (let i = 0; i < 8; i++) add(pill(0.1, 0.2), i % 2 ? '#d9924a' : '#c97f3a', [x - 1.45 + i * 0.41, 1.63, BACK + 0.16], [0, 0, Math.PI / 2]);
    add(pill(0.2, 0.5), '#d9924a', [x, 2.2, BACK + 0.12], [0, 0, Math.PI / 2], [1, 1, 0.5]);
    BAKE_TABLES.forEach((at, i) => {
      add(tube(0.52, 0.52, 0.06, 22), '#fff8ea', [at.x, 0.62, at.z]);
      add(tube(0.54, 0.54, 0.03, 22), ['#e63946', '#3f8efc', '#38b36b'][i]!, [at.x, 0.6, at.z]);
      add(tube(0.06, 0.2, 0.6, 10), WOOD, [at.x, 0.3, at.z]);
      add(tube(0.05, 0.04, 0.12, 10), '#ffffff', [at.x + 0.3, 0.71, at.z + 0.1]);
      add(ball(0.06, 8), '#ff8fab', [at.x + 0.3, 0.82, at.z + 0.1]);
      const seat = BAKE_SEATS[i]!;
      add(tube(0.22, 0.22, 0.05, 14), LIGHT_WOOD, [seat.x, STOOL, seat.z]);
      add(tube(0.05, 0.12, STOOL, 10), DARK_WOOD, [seat.x, STOOL / 2, seat.z]);
    });
  }

  protected show(world: World, time: number): void {
    // Baking in the oven, or ready on the counter.
    for (let slot = 0; slot < MAX_OVENS; slot++)
      BAKE_IDS.forEach((id, i) => {
        const at = slot * BAKE_IDS.length + i;
        const bake = world.oven[slot];
        if (bake?.id !== id) this.pictures.hide(at);
        else if (bake.ticks > 0) this.pictures.put(at, MOUTHS[slot]!, 0.86, OVEN.z + OVEN.d / 2 + 0.24, 0.46, 0.46, 0.85 + Math.sin(time * 4 + slot) * 0.1);
        else this.pictures.put(at, COUNTERS.bakery.x + (slot - 1) * 0.72, TOP + 0.3 + Math.sin(time * 3 + slot) * 0.03, COUNTERS.bakery.z, 0.58, 0.58, 1);
      });
  }
}

// --- Flowers ---------------------------------------------------------------------

const RESULTS: { parts: FlowerId[]; makes: FlowerId }[] = [
  { parts: ['redFlower', 'yellowFlower'], makes: 'orangeFlower' },
  { parts: ['redFlower', 'blueFlower'], makes: 'purpleFlower' },
  { parts: ['yellowFlower', 'blueFlower'], makes: 'greenFlower' },
  { parts: ['orangeFlower', 'purpleFlower', 'greenFlower'], makes: 'rainbowFlower' },
];
/** Every mix hangs on the wall: what goes together, and below it what comes out. */
const PANELS = RESULTS.map((mix, i) => ({ ...mix, x: 316.1 + i * 2.27 }));
const SHOWN = PANELS.flatMap(({ parts, makes, x }) => [
  ...parts.map((kind, i) => ({ kind, x: x + (i - (parts.length - 1) / 2) * 0.56, y: 2.3, size: 0.42 })),
  { kind: makes, x, y: 1.62, size: 0.62 },
]);

class FlowerShopView extends ShopView {
  constructor() {
    super('flowerShop', SHOWN.map(({ kind }) => kind));
  }

  protected furnish(add: Add): void {
    for (const { x, parts } of PANELS) {
      add(block(1.86, 1.42, 0.05), '#5aa845', [x, 1.93, BACK + 0.04]);
      add(block(1.74, 1.3, 0.05), '#fffdf5', [x, 1.93, BACK + 0.06]);
      for (let i = 1; i < parts.length; i++) {
        const plus = x + (i - parts.length / 2) * 0.56;
        add(block(0.12, 0.035, 0.03), '#5b4636', [plus, 2.3, BACK + 0.1]);
        add(block(0.035, 0.12, 0.03), '#5b4636', [plus, 2.3, BACK + 0.1]);
      }
      add(cone(0.08, 0.12, 3), '#5b4636', [x, 1.99, BACK + 0.1], [Math.PI, 0, 0], [1, 1, 0.3]);
    }
    const colors = ['#e63946', '#ffd02e', '#3f8efc', '#ff8c2e', '#9b5de5', '#ff8fab'];
    BUCKET_TABLES.forEach(({ x, z }, t) => {
      table(add, x, z, 2.1, 0.8, 0.4, '#c78a52');
      for (let i = 0; i < 3; i++) {
        const cx = x - 0.66 + i * 0.66;
        add(tube(0.2, 0.15, 0.3, 12), i % 2 ? '#8d99ae' : '#c96f4a', [cx, 0.58, z]);
        for (let j = 0; j < 7; j++) {
          const [fx, fz] = [cx + Math.sin(j * 0.9) * 0.15, z + Math.cos(j * 0.9) * 0.12];
          add(tube(0.012, 0.012, 0.22, 5), '#4f9a40', [fx, 0.8, fz]);
          add(ball(0.085, 8), colors[i + t * 3]!, [fx, 0.92 + (j % 2) * 0.06, fz]);
        }
      }
    });
    // Ribbon and paper for bouquets.
    const { x, z } = COUNTERS.flowerShop;
    add(tube(0.07, 0.07, 0.7, 10), '#ff8fab', [x - 0.6, TOP + 0.09, z], [0, 0, Math.PI / 2]);
    add(ring(0.1, 0.04), '#e63946', [x + 0.7, TOP + 0.07, z], [Math.PI / 2, 0, 0]);
    for (const at of [315.5, 323.5]) {
      add(tube(0.24, 0.17, 0.4, 12), '#c96f4a', [at, 0.2, -1.9]);
      add(ball(0.3, 10), '#5fae4b', [at, 0.62, -1.9]);
      for (let j = 0; j < 8; j++) add(ball(0.06, 6), '#ff8fab', [at + Math.sin(j * 1.9) * 0.26, 0.55 + (j % 3) * 0.12, -1.9 + Math.abs(Math.cos(j * 1.9)) * 0.26]);
    }
  }

  protected show(world: World): void {
    SHOWN.forEach(({ kind, x, y, size }, i) => this.pictures.put(i, x, y, BACK + 0.26, size, size, BASIC_FLOWERS.includes(kind) || knowsFlower(world, kind) ? 1 : 0.07));
  }
}

// --- Tools -------------------------------------------------------------------------

const HELPER_PICTURES: IconName[] = ['bigSprinkler', 'feeder', 'collectCart'];

class WorkshopView extends ShopView {
  constructor() {
    super('workshop', HELPER_PICTURES);
  }

  protected furnish(add: Add): void {
    const front = FURNACE.z + FURNACE.d / 2;
    add(block(FURNACE.w, 1.5, FURNACE.d), '#8d97a3', [FURNACE.x, 0.75, FURNACE.z]);
    add(block(FURNACE.w + 0.12, 0.12, FURNACE.d + 0.1), '#6b7583', [FURNACE.x, 1.54, FURNACE.z]);
    add(block(0.7, 1.15, 0.6), '#7c8794', [FURNACE.x, 2.15, FURNACE.z - 0.2]);
    add(block(0.9, 0.72, 0.04), '#3a2f2c', [FURNACE.x, 0.7, front + 0.01]);
    for (let i = 0; i < 5; i++) add(cone(0.1 + (i % 2) * 0.04, 0.34 + (i % 3) * 0.1, 8), i % 2 ? '#ffd36b' : '#ff8c2e', [FURNACE.x - 0.3 + i * 0.15, 0.56, front + 0.06], undefined, [1, 1, 0.4]);
    // The anvil on its block.
    add(tube(0.26, 0.3, 0.4, 12), WOOD, [ANVIL.x, 0.2, ANVIL.z]);
    add(block(0.28, 0.14, 0.22), '#4a5568', [ANVIL.x, 0.47, ANVIL.z]);
    add(block(0.62, 0.14, 0.27), '#5c6b7a', [ANVIL.x, 0.61, ANVIL.z]);
    add(cone(0.11, 0.26, 10), '#5c6b7a', [ANVIL.x + 0.42, 0.62, ANVIL.z], [0, 0, -Math.PI / 2]);
    add(block(0.3, 0.05, 0.1), '#ff8c2e', [ANVIL.x - 0.05, 0.7, ANVIL.z]);
    // Tools on the wall, wood and stone on the counter.
    add(block(3.4, 0.09, 0.08), DARK_WOOD, [352.6, 2.2, BACK + 0.06]);
    for (let i = 0; i < 6; i++) {
      const x = 351.2 + i * 0.56;
      add(tube(0.03, 0.03, 0.66, 7), WOOD, [x, 1.84, BACK + 0.12]);
      if (i % 3 === 0) add(block(0.28, 0.15, 0.1), '#5c6b7a', [x, 1.52, BACK + 0.12]);
      else if (i % 3 === 1) add(ring(0.13, 0.04, Math.PI * 1.4), '#8d99ae', [x, 1.46, BACK + 0.12]);
      else add(block(0.16, 0.34, 0.04), '#aab4c0', [x, 1.44, BACK + 0.12]);
    }
    const { x, z } = COUNTERS.workshop;
    for (let i = 0; i < 3; i++) add(tube(0.08, 0.08, 0.5, 10), i === 2 ? '#e5bd86' : WOOD, [x - 0.7 + (i % 2) * 0.17 + (i === 2 ? 0.085 : 0), TOP + 0.1 + (i === 2 ? 0.14 : 0), z], [Math.PI / 2, 0, 0]);
    for (const [i, r] of [0.14, 0.11, 0.09].entries()) add(ball(r, 7), '#9aa5b1', [x + 0.45 + i * 0.24, TOP + 0.08, z]);
    for (const stand of HELPER_STANDS) {
      add(block(0.86, 0.34, 0.66), '#8a6f5c', [stand.x, 0.17, stand.z]);
      add(block(0.94, 0.06, 0.74), '#ffc93c', [stand.x, 0.36, stand.z]);
    }
  }

  protected show(_world: World, time: number): void {
    HELPER_STANDS.forEach(({ x, z }, i) => this.pictures.put(i, x, 0.78 + Math.sin(time * 1.4 + i) * 0.02, z, 0.74, 0.74, 1));
  }
}

/** The insides of the four shops. */
export const shopViews = (): Record<ShopId, ShopView> => ({ shop: new SeedShopView(), bakery: new BakeryView(), flowerShop: new FlowerShopView(), workshop: new WorkshopView() });
