import * as THREE from 'three';
import { BOULDER, CABLE_STATION, CARTS, CAVE_EXIT, CAVE_MOUTH, HALLS, MOUNTAIN_GATE, ORES, PINES, SLOPE, STONES, TAPS } from '../data/mountains';
import { hallAt } from '../sim/mountains';
import type { World } from '../sim/types';
import { instanced } from './crops';
import { glowPools, type Occluder, treeShape } from './props';
import { ball, block, cone, jewel, paint, pill, ring, Shaper, type Triple, tube } from './shaper';

const WOOD = '#a86f3f';
const DARK_WOOD = '#6b4226';
const GREYS = ['#98a2ad', '#a9b3bd', '#8a949f'];
const CAVE_GREYS = ['#6f6684', '#7d7394', '#645b78'];
const CRYSTALS = ['#b58cf0', '#7fdcf2', '#ff9fd2'];
const BONE = '#f2e6cc';

type Add = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple, size?: Triple | number) => void;

/** The arch both gates share: two piles of stones, a beam and a snowy top. It stands across the z axis. */
export function mountainArch(add: Add): void {
  for (const x of [-1.25, 1.25]) {
    for (let i = 0; i < 4; i++) add(ball(0.36 - i * 0.045, 8), GREYS[i % 3]!, [x + (i % 2) * 0.05, 0.22 + i * 0.5, 0], [0, i * 1.3, 0], [1, 0.85, 0.9]);
    add(tube(0.12, 0.12, 0.5, 8), WOOD, [x, 2, 0]);
  }
  add(tube(0.14, 0.14, 3.1, 9), WOOD, [0, 2.25, 0], [0, 0, Math.PI / 2]);
  for (const [x, size] of [[-0.42, 0.75], [0.4, 0.62], [0, 1]] as const) {
    add(cone(0.42 * size, 0.85 * size, 7), '#8d97a3', [x, 2.33 + 0.42 * size, 0.02]);
    add(cone(0.185 * size, 0.36 * size, 7), '#ffffff', [x, 2.36 + 0.67 * size, 0.02]);
  }
}

/** A station of the cable car, with its cabin and the cable leaving to the back or the front. */
export function cableStation(add: Add, away: -1 | 1): void {
  add(block(1.9, 0.16, 1.7), '#8a949f', [0, 0.08, 0]);
  for (const x of [-0.85, 0.85]) add(tube(0.09, 0.11, 3, 8), WOOD, [x, 1.5, -0.6 * -away]);
  add(block(2.2, 0.14, 1.9), '#c65f3a', [0, 3.05, 0], [0.12, 0, 0]);
  add(block(2.24, 0.08, 1.94), '#ffffff', [0, 3.16, 0], [0.12, 0, 0]);
  add(block(1.25, 1.15, 1), '#e4572e', [0, 0.95, 0]);
  add(block(1.27, 0.5, 0.7), '#cdefff', [0, 1.15, 0]);
  add(block(0.95, 0.5, 1.02), '#cdefff', [0, 1.15, 0]);
  add(block(1.35, 0.12, 1.1), '#fff3dc', [0, 1.56, 0]);
  add(tube(0.05, 0.05, 1.1, 8), '#5c6b7a', [0, 2.15, 0]);
  add(tube(0.035, 0.035, 34, 6), '#4a5568', [0, 2.7 + 16 * Math.sin(0.5), away * 16.9 * Math.cos(0.5)], [away * (Math.PI / 2 - 0.5), 0, 0]);
}

const adder = (s: Shaper<'m'>): Add => (shape, color, at, turn, size) => void s.add('m', shape, color, { at, turn, size });

/** Everything on the slope that stays where it is. */
function slope(): THREE.Mesh {
  const s = new Shaper<'m'>();
  const add = adder(s);
  const middle = { x: (SLOPE.x0 + SLOPE.x1) / 2, z: (SLOPE.z0 + SLOPE.z1) / 2 };
  add(new THREE.PlaneGeometry(150, 120).rotateX(-Math.PI / 2), '#a3bd84', [middle.x, 0, middle.z]);
  for (let i = 0; i < 110; i++) {
    const a = i * 2.399;
    const r = Math.sqrt(i / 110) * 19;
    add(new THREE.CircleGeometry(0.4 + (i % 5) * 0.2, 9), ['#95b077', '#b1c892', '#b9bda4'][i % 3]!, [middle.x + Math.sin(a) * r, 0.005, middle.z + Math.cos(a) * r * 0.8], [-Math.PI / 2, 0, 0]);
    if (i % 4 === 0) add(ball(0.1 + (i % 3) * 0.05, 7), GREYS[i % 3]!, [middle.x + Math.cos(a) * r * 0.9, 0.04, middle.z + Math.sin(a) * r * 0.55], [0, i, 0], [1.2, 0.7, 1]);
  }
  // A path of gravel from the gate to the cave.
  for (let i = 0; i <= 36; i++) {
    const t = i / 36;
    const x = MOUNTAIN_GATE.x + (CAVE_MOUTH.x - MOUNTAIN_GATE.x) * t + Math.sin(t * Math.PI) * 1.3;
    add(new THREE.CircleGeometry(0.75 + (i % 3) * 0.08, 12), '#d8d0bd', [x, 0.01 + (i % 2) * 0.001, MOUNTAIN_GATE.z + 1 + (CAVE_MOUTH.z - MOUNTAIN_GATE.z - 1) * t], [-Math.PI / 2, 0, 0]);
  }
  // The rock wall at the back, with the way into the cave.
  for (let i = 0; i <= 30; i++) {
    const x = SLOPE.x0 - 4 + i * 1.15;
    const beside = Math.abs(x - CAVE_MOUTH.x);
    if (beside < 1.5) continue;
    add(ball(1.45 + (i % 3) * 0.2, 8), GREYS[i % 3]!, [x, 0.7, SLOPE.z0 - 1.35], [0, i, 0], [1, 1.15 + (i % 4) * 0.12, 0.9]);
    add(ball(1.5 + (i % 4) * 0.2, 8), GREYS[(i + 1) % 3]!, [x + 0.4, 2.3 + (i % 2) * 0.4, SLOPE.z0 - 2.6], [0, i * 2, 0], [1.1, 1.1, 1]);
  }
  const { x: mx } = CAVE_MOUTH;
  const mz = SLOPE.z0 - 0.65;
  add(block(2.6, 2.6, 0.1), '#2a2438', [mx, 1.3, mz - 0.55]);
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) add(ball(0.62 - i * 0.04, 8), GREYS[(i + 1) % 3]!, [mx + side * (1.55 - i * i * 0.075), 0.35 + i * 0.72, mz], [0, i, 0]);
  for (let i = -1; i <= 1; i++) add(ball(0.72, 8), GREYS[i + 1]!, [mx + i * 0.75, 3 + (i ? 0 : 0.2), mz], [0, i, 0]);
  for (const side of [-1, 1]) {
    add(tube(0.09, 0.1, 2.2, 8), WOOD, [mx + side * 1, 1.1, mz + 0.3]);
    add(ball(0.13, 10), '#ffe08a', [mx + side * 0.72, 1.75, mz + 0.42]);
  }
  add(tube(0.1, 0.1, 2.3, 8), WOOD, [mx, 2.2, mz + 0.3], [0, 0, Math.PI / 2]);
  // High mountains behind it.
  for (let i = 0; i < 11; i++) {
    const [x, z] = [SLOPE.x0 - 14 + i * 5.4, SLOPE.z0 - 9 - (i % 3) * 5];
    const h = 9 + ((i * 3.7) % 7);
    add(cone(h * 0.62, h, 8), GREYS[i % 3]!, [x, h / 2 - 0.5, z], [0, i, 0]);
    add(cone(h * 0.215, h * 0.34, 8), '#ffffff', [x, h * 0.835 - 0.45, z], [0, i, 0]);
  }
  // Boulders close the sides; the front stays low, for the view.
  for (let i = 0; i <= 17; i++) {
    const z = SLOPE.z0 + (i / 17) * (SLOPE.z1 - SLOPE.z0 + 1);
    const high = 1 - i / 34;
    for (const side of [-1, 1]) add(ball(1 + (i % 3) * 0.16, 8), GREYS[(i + side + 3) % 3]!, [side < 0 ? SLOPE.x0 - 1 : SLOPE.x1 + 1, 0.4 * high, z], [0, i, 0], [1, 1.2 * high, 1]);
  }
  for (let i = 0; i <= 24; i++) {
    const x = SLOPE.x0 - 1 + (i / 24) * (SLOPE.x1 - SLOPE.x0 + 2);
    if (Math.abs(x - MOUNTAIN_GATE.x) > 1.9) add(ball(0.72 + (i % 3) * 0.1, 8), GREYS[i % 3]!, [x, 0.18, SLOPE.z1 + 0.95], [0, i, 0], [1.1, 0.8, 1]);
  }
  add(ball(BOULDER.r * 1.08, 10), GREYS[0]!, [BOULDER.x, 0.45, BOULDER.z], [0, 0.4, 0], [1.05, 0.95, 1]);
  add(ball(0.5, 9), GREYS[1]!, [BOULDER.x + 0.75, 0.22, BOULDER.z + 0.55]);
  for (let i = 0; i < 5; i++) add(ball(0.2, 7), '#7fae5c', [BOULDER.x - 0.4 + i * 0.2, 1.32 - Math.abs(i - 2) * 0.05, BOULDER.z + (i % 2) * 0.2], [0, 0, 0], [1.3, 0.4, 1]);
  // Little mountain flowers.
  for (let i = 0; i < 26; i++) {
    const [x, z] = [SLOPE.x0 + 1 + ((i * 7.7) % 24), SLOPE.z0 + 2.5 + ((i * 4.9) % 18)];
    if (Math.abs(x - MOUNTAIN_GATE.x) < 3) continue;
    add(tube(0.014, 0.014, 0.18, 5), '#5aa845', [x, 0.09, z]);
    add(ball(0.075, 7), ['#ffffff', '#8fb4ff', '#ffe08a'][i % 3]!, [x, 0.2, z], [0, 0, 0], [1, 0.6, 1]);
  }
  cableStation((shape, color, [x, y, z], turn, size) => add(shape, color, [CABLE_STATION.x + x, y, CABLE_STATION.z + z], turn, size), -1);
  mountainArch((shape, color, [x, y, z], turn, size) => add(shape, color, [MOUNTAIN_GATE.x + x, y, MOUNTAIN_GATE.z + 0.7 + z], turn, size));
  const mesh = s.mesh('m');
  mesh.receiveShadow = true;
  return mesh;
}

/** One hall of the cave: rock around a floor, open towards the viewer. What glows is separate. */
function hall(index: number): THREE.Group {
  const { middle, x0, x1, z0, z1 } = HALLS[index]!;
  const s = new Shaper<'m'>();
  const g = new Shaper<'m'>();
  const add = adder(s);
  const glow = adder(g);
  const pools: [number, number, number][] = [];
  const floor = ['#8b7f95', '#7f7a9c', '#a08c7c'][index]!;
  add(block(x1 - x0 + 3, 0.3, z1 - z0 + 3), floor, [middle, -0.15, (z0 + z1) / 2]);
  for (let i = 0; i < 46; i++) {
    const [x, z] = [x0 + ((i * 5.3) % 18), z0 + ((i * 3.1) % 13)];
    add(new THREE.CircleGeometry(0.4 + (i % 4) * 0.22, 9), ['#9a8ea4', '#8f8aac', '#b09c8b'][index]!, [x, 0.004, z], [-Math.PI / 2, 0, 0]);
    add(ball(0.09 + (i % 3) * 0.04, 6), CAVE_GREYS[i % 3]!, [x, 0.03, z], [0, i, 0], [1.3, 0.6, 1]);
  }
  for (let i = 0; i <= 17; i++) {
    const x = x0 - 0.8 + i * 1.15;
    for (let row = 0; row < 3; row++) add(ball(1.15 + ((i + row) % 3) * 0.15, 8), CAVE_GREYS[(i + row) % 3]!, [x + (row % 2) * 0.5, 0.6 + row * 1.35, z0 - 1.25 - row * 0.45], [0, i + row, 0]);
    if (i % 3 === 1) add(cone(0.24, 0.9, 7), CAVE_GREYS[1]!, [x, 3.4, z0 - 0.6], [Math.PI, 0, 0]);
  }
  for (let i = 0; i <= 11; i++) {
    const z = z0 - 0.5 + i * 1.2;
    const high = 1.5 - (i / 11) * 1.15;
    for (const side of [-1, 1]) add(ball(1.1, 8), CAVE_GREYS[(i + side + 3) % 3]!, [side < 0 ? x0 - 1.05 : x1 + 1.05, 0.55 * high, z], [0, i, 0], [0.95, 1.35 * high, 1]);
  }
  for (let i = 0; i <= 18; i++) {
    const x = x0 - 0.6 + i * 1.07;
    if (index === 0 && Math.abs(x - CAVE_EXIT.x) < 1.4) continue;
    add(ball(0.55 + (i % 3) * 0.08, 8), CAVE_GREYS[i % 3]!, [x, 0.12, z1 + 0.85], [0, i, 0], [1.1, 0.7, 1]);
  }
  STONES.forEach(({ x, z, r }, i) => {
    const h = i === 2 ? 1.7 : 0.95;
    add(cone(r, h, 8), CAVE_GREYS[1]!, [middle + x, h / 2, z]);
    add(cone(r * 0.6, h * 0.6, 8), CAVE_GREYS[0]!, [middle + x + 0.45, h * 0.3, z + 0.2]);
  });
  // Mushrooms that give a soft light.
  const mushrooms: [number, number, number][] = [[-8.2, -6.2, 1], [-3.9, -6.4, 0.8], [4.4, -6.4, 0.9], [-8.4, -1.2, 0.9], [8.4, -1.6, 1], [8.3, 3.2, 0.7], [-8.4, 3.6, 0.7]];
  mushrooms.forEach(([x, z, size], i) => {
    const color = ['#7ff0d8', '#9fd0ff', '#ffc4f0'][(i + index) % 3]!;
    for (const [dx, dz, k] of [[0, 0, 1], [0.35, 0.15, 0.65], [-0.28, 0.2, 0.5]] as const) {
      const r = 0.3 * size * k;
      add(tube(r * 0.3, r * 0.42, r * 2.2, 8), '#efe6ff', [middle + x + dx, r * 1.1, z + dz]);
      glow(new THREE.SphereGeometry(r, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), color, [middle + x + dx, r * 1.9, z + dz], [0, 0, 0], [1, 0.8, 1]);
    }
    pools.push([middle + x, z, 1.8 * size]);
  });
  const lamp = (x: number, z: number) => {
    add(tube(0.06, 0.08, 1.7, 8), DARK_WOOD, [middle + x, 0.85, z]);
    add(block(0.4, 0.06, 0.06), DARK_WOOD, [middle + x + 0.15, 1.68, z]);
    add(cone(0.16, 0.12, 8), '#4a5568', [middle + x + 0.3, 1.6, z]);
    glow(ball(0.12, 10), '#ffe08a', [middle + x + 0.3, 1.46, z]);
    pools.push([middle + x + 0.3, z, 3.4]);
  };
  lamp(-4.4, -6.3);
  lamp(3.8, -6.3);
  if (index === 0) {
    // Props of wood, and daylight on the way out.
    for (const x of [-7.4, 0.8]) {
      for (const dx of [-1.1, 1.1]) add(tube(0.13, 0.15, 3, 8), WOOD, [middle + x + dx, 1.5, z0 - 0.35]);
      add(tube(0.14, 0.14, 2.8, 8), DARK_WOOD, [middle + x, 3, z0 - 0.35], [0, 0, Math.PI / 2]);
    }
    for (const side of [-1, 1]) {
      add(tube(0.09, 0.11, 1.3, 8), WOOD, [CAVE_EXIT.x + side * 1.2, 0.65, z1 + 0.6]);
      glow(ball(0.13, 10), '#ffe08a', [CAVE_EXIT.x + side * 1.2, 1.4, z1 + 0.6]);
    }
    glow(new THREE.PlaneGeometry(2, 2.2).rotateX(-Math.PI / 2), '#fff3c4', [CAVE_EXIT.x, 0.015, z1 + 0.35]);
    pools.push([CAVE_EXIT.x, z1, 3]);
  }
  if (index === 1) {
    const clusters: [number, number, number][] = [[-7.4, -6.6, 1.5], [0.8, -6.9, 1.9], [7.9, -6.8, 1.2], [-8.7, 0.8, 1.1], [8.8, 1.2, 1]];
    clusters.forEach(([x, z, size], i) => {
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05 + i;
        const h = size * (k === 0 ? 1 : 0.5 + (k % 3) * 0.12);
        glow(jewel(0.3), CRYSTALS[(i + (k % 2)) % 3]!, [middle + x + (k ? Math.sin(a) * 0.45 * size : 0), h * 0.55, z + (k ? Math.cos(a) * 0.3 * size : 0)], [k ? Math.cos(a) * 0.4 : 0, a, k ? -Math.sin(a) * 0.4 : 0], [size * 0.8, h * 2.6, size * 0.8]);
      }
      pools.push([middle + x, z, 2.6 * size]);
    });
  }
  if (index === 2) {
    // A very old friend, asleep in the wall.
    const [bx, by, bz] = [middle - 1.6, 1.7, z0 + 0.05];
    for (let i = 0; i < 13; i++) add(ball(0.16 - Math.max(0, i - 7) * 0.014, 8), BONE, [bx - 2.2 + i * 0.36, by + Math.sin(i * 0.32) * 0.5, bz]);
    for (let i = 0; i < 6; i++) add(ring(0.62 - Math.abs(i - 2.5) * 0.07, 0.05, Math.PI * 0.8), BONE, [bx - 1.2 + i * 0.34, by + 0.12, bz + 0.05], [0.25, 0.5, Math.PI * 1.1]);
    add(ball(0.42, 12), BONE, [bx - 2.75, by + 0.2, bz + 0.1], [0, 0, -0.2], [1.3, 0.85, 0.6]);
    add(ball(0.11, 8), '#4a3f58', [bx - 2.85, by + 0.32, bz + 0.34]);
    for (let i = 0; i < 5; i++) add(cone(0.045, 0.14, 6), '#ffffff', [bx - 3.15 + i * 0.13, by - 0.08, bz + 0.3], [Math.PI, 0, 0]);
    for (const x of [-0.9, 0.9]) {
      add(pill(0.075, 0.5), BONE, [bx + x, by - 0.6, bz + 0.05], [0, 0, 0.3]);
      add(pill(0.065, 0.42), BONE, [bx + x + 0.05, by - 1.1, bz + 0.1], [0, 0, -0.35]);
    }
    // Shells from an ancient sea lie in the floor.
    for (const [x, z, r] of [[-3.4, 3.6, 0.5], [3, 3.9, 0.42], [2.4, -1.6, 0.55]] as const)
      for (let i = 0; i < 3; i++) add(ring(r * (1 - i * 0.3), 0.05), '#d9c39a', [middle + x + i * 0.05, 0.02, z], [Math.PI / 2, 0, 0]);
  }
  // Rails run along the back wall into the dark.
  const cart = CARTS[index]!;
  add(new THREE.CircleGeometry(1.25, 20), '#231d30', [x1 - 0.1, 1, cart.z], [0, -Math.PI / 2, 0]);
  for (let i = 0; i < 9; i++) add(block(0.14, 0.06, 1.05), DARK_WOOD, [cart.x - 1.4 + i * 0.5, 0.03, cart.z]);
  for (const z of [-0.32, 0.32]) add(block(4.4, 0.07, 0.07), '#aab4c0', [cart.x + 0.5, 0.09, cart.z + z]);
  mineCart((shape, color, [x, y, z], turn, size) => add(shape, color, [cart.x + x, y, cart.z + z], turn, size));
  const group = new THREE.Group();
  const solid = s.mesh('m');
  solid.castShadow = false;
  const shining = new THREE.Mesh(g.geometry('m'), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const light = new THREE.Mesh(glowPools(pools), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.24, depthWrite: false, blending: THREE.AdditiveBlending }));
  group.add(solid, shining, light);
  return group;
}

function mineCart(add: Add): void {
  add(block(1.3, 0.5, 0.8), '#6b7a8f', [0, 0.58, 0]);
  add(block(1.42, 0.09, 0.92), '#8d99ae', [0, 0.85, 0]);
  add(block(1.1, 0.03, 0.62), '#3a3348', [0, 0.89, 0]);
  add(block(0.3, 0.3, 0.02), '#ffc93c', [0, 0.58, 0.41], [0, 0, Math.PI / 4]);
  for (const x of [-0.42, 0.42]) for (const z of [-0.36, 0.36]) {
    add(tube(0.19, 0.19, 0.08, 14), '#4a5568', [x, 0.25, z], [Math.PI / 2, 0, 0]);
    add(tube(0.07, 0.07, 0.1, 10), '#ffc93c', [x, 0.25, z], [Math.PI / 2, 0, 0]);
  }
}

/** Rocks that children tap: with crystals while something is inside, and a heap of rubble after that. */
class Rocks {
  readonly group = new THREE.Group();
  private readonly mine: { index: number; x: number; z: number; taps: number; shake: number }[];
  private readonly full: THREE.InstancedMesh;
  private readonly rubble: THREE.InstancedMesh;
  private readonly sparkle: THREE.InstancedMesh;
  private readonly at = new THREE.Object3D();

  constructor(inside: boolean) {
    this.mine = ORES.flatMap(({ x, z, hall: at }, index) => (at > 0 === inside ? [{ index, x, z, taps: 0, shake: 0 }] : []));
    const greys = inside ? CAVE_GREYS : GREYS;
    const s = new Shaper<'m'>();
    const add = adder(s);
    add(ball(0.62, 9), greys[1]!, [0, 0.42, 0], [0, 0.5, 0], [1.1, 1, 0.95]);
    add(ball(0.42, 8), greys[0]!, [0.42, 0.24, 0.18]);
    add(ball(0.36, 8), greys[2]!, [-0.45, 0.22, 0.15]);
    for (const [x, y, z, c, lean] of [[0.12, 0.98, 0.18, 0, -0.2], [-0.24, 0.84, 0.32, 1, 0.45], [0.42, 0.68, 0.36, 2, -0.7], [-0.02, 0.55, 0.6, 0, 0.1]] as const) add(jewel(0.15), CRYSTALS[c]!, [x, y, z], [0.35, 0, lean], [0.8, 1.6, 0.8]);
    this.full = instanced(s.geometry('m'), paint, this.mine.length, !inside);
    const r = new Shaper<'m'>();
    const heap = adder(r);
    for (let i = 0; i < 8; i++) heap(ball(0.2 + (i % 3) * 0.06, 7), greys[i % 3]!, [Math.sin(i * 2.4) * 0.38, 0.1 + (i === 0 ? 0.16 : 0), Math.cos(i * 2.4) * 0.34], [0, i, 0], [1.1, 0.8, 1]);
    this.rubble = instanced(r.geometry('m'), paint, this.mine.length, !inside);
    this.sparkle = instanced(jewel(0.07), new THREE.MeshBasicMaterial({ color: '#ffffff' }), this.mine.length * 3, false);
    this.group.add(this.full, this.rubble, this.sparkle);
  }

  private put(mesh: THREE.InstancedMesh, x: number, y: number, z: number, turn: number, lean: number, size: number): void {
    this.at.position.set(x, y, z);
    this.at.rotation.set(0, turn, lean);
    this.at.scale.setScalar(size);
    this.at.updateMatrix();
    mesh.setMatrixAt(mesh.count++, this.at.matrix);
  }

  update(world: World, time: number, seconds: number): void {
    const meshes = [this.full, this.rubble, this.sparkle];
    for (const mesh of meshes) mesh.count = 0;
    for (const rock of this.mine) {
      const taps = world.rocks[rock.index] ?? 0;
      if (taps < rock.taps) rock.shake = 0.35;
      rock.taps = taps;
      rock.shake = Math.max(0, rock.shake - seconds);
      const { x, z, index } = rock;
      if (taps === 0) {
        this.put(this.rubble, x, 0, z, index, 0, 1);
        continue;
      }
      this.put(this.full, x, 0, z, Math.sin(index * 2.3) * 0.35, Math.sin(time * 45) * rock.shake * 0.15, 0.86 + (taps / TAPS) * 0.14);
      for (let i = 0; i < 3; i++) {
        const phase = (time * 0.6 + index * 0.37 + i / 3) % 1;
        this.put(this.sparkle, x + Math.sin(index + i * 2.1) * 0.6, 0.6 + ((i * 0.37 + index * 0.2) % 0.8), z + 0.55, time * 2, 0, Math.sin(phase * Math.PI) ** 6 * 1.5 + 0.001);
      }
    }
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

/** The slope and the cave. Only drawn for the half that is there. */
export class MountainView {
  readonly slope = new THREE.Group();
  readonly cave = new THREE.Group();
  readonly occluders: Occluder[] = [];
  private readonly halls = HALLS.map((_, i) => hall(i));
  private readonly rocks = [new Rocks(false), new Rocks(true)];
  private before = 0;

  constructor() {
    this.slope.add(slope(), this.rocks[0]!.group);
    const shape = treeShape(1);
    for (const { x, z } of PINES) {
      const mesh = new THREE.Mesh(shape, paint);
      mesh.position.set(x, 0, z);
      mesh.scale.setScalar(1.15);
      mesh.castShadow = mesh.receiveShadow = true;
      this.slope.add(mesh);
      this.occluders.push({ mesh, x, z, halfWidth: 1.1, front: z + 0.6, height: 3.4 });
    }
    this.cave.add(...this.halls, this.rocks[1]!.group);
  }

  /** Shows the hall that belongs to this place. */
  showHall(x: number): void {
    const here = hallAt(x);
    this.halls.forEach((group, i) => (group.visible = i === here));
  }

  update(world: World, time: number): void {
    const seconds = Math.min(0.1, time - this.before);
    this.before = time;
    for (const rocks of this.rocks) rocks.update(world, time, seconds);
  }
}
