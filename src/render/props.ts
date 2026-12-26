import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { IDEAS } from '../data/ideas';
import { ANIMAL_STORE, BAKERY, BOUND, DECO_CART, FLOWER_SHOP, HOUSES, type HouseId, LAMPS, MUSEUM, PATH_WIDTH, pathDistance, PLACES, POND, SCHOOL, SHOP, SPOTS, TILE, tileCenter, TREES, WORKSHOP } from '../data/layout';
import { beachOpen, museumOpen } from '../sim/beach';
import { seasonOf } from '../sim/seasons';
import { bakeryOpen, somethingReady } from '../sim/bakery';
import { flowerShopOpen, storeOpen } from '../sim/economy';
import { schoolOpen } from '../sim/school';
import { ideaStatus } from '../sim/ideas';
import type { IdeaId, World } from '../sim/types';
import { FIELD_IDEAS, fieldFor } from '../sim/world';
import { mountainOpen } from '../sim/mountains';
import { workshopOpen } from '../sim/workshop';
import { forestOpen } from '../sim/forest';
import { beachArch } from './beach';
import { farmArch } from './farms';
import { forestArch } from './forest';
import { mountainArch } from './mountains';
import { Wardrobe } from './seasons';
import { ball, block, cone, paint, pill, ring, Shaper, star, type Triple, tube } from './shaper';

const WOOD = '#a86f3f';
const DARK_WOOD = '#7d4f2b';
const CREAM = '#fff3dc';
const GLASS = '#9fd8ee';

/** Something tall that turns see-through when it hides a player. */
export interface Occluder {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  halfWidth: number;
  front: number;
  height: number;
  /** Drawn together with others of its kind; its own mesh only shows while it is see-through. */
  crowd?: { mesh: THREE.InstancedMesh; index: number; matrix: THREE.Matrix4 };
}

const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);

const ghost = paint.clone();
ghost.transparent = true;
ghost.opacity = 0.3;
ghost.depthWrite = false;

export function setHidden(occluder: Occluder, hidden: boolean): void {
  const { mesh, crowd } = occluder;
  mesh.material = hidden ? ghost : paint;
  if (!crowd || mesh.visible === hidden) return;
  mesh.visible = hidden;
  crowd.mesh.setMatrixAt(crowd.index, hidden ? NOWHERE : crowd.matrix);
  crowd.mesh.instanceMatrix.needsUpdate = true;
}

const HOUSE_COLORS: Record<HouseId, { wall: string; roof: string; door: string }> = {
  players: { wall: '#fff0d2', roof: '#e4572e', door: '#2a9d8f' },
  shopkeeper: { wall: '#d8f0f5', roof: '#3a6ea5', door: '#f3a712' },
  gardener: { wall: '#eaf5cf', roof: '#5aa845', door: '#a86f3f' },
  child: { wall: '#ffe0ea', roof: '#d95d8a', door: '#7b5ea7' },
  newcomer: { wall: '#eee3fa', roof: '#7b5ea7', door: '#ffd93d' },
};

/** A gable roof with its triangle facing the camera. */
export function roof(width: number, height: number, depth: number): THREE.BufferGeometry {
  const triangle = new THREE.Shape([new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0), new THREE.Vector2(0, height)]);
  return mergeVertices(new THREE.ExtrudeGeometry(triangle, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2));
}

/** Pools of light: bright in the middle, fading to nothing. */
export function glowPools(pools: [x: number, z: number, radius: number][]): THREE.BufferGeometry {
  return mergeGeometries(
    pools.map(([x, z, radius]) => {
      const pool = new THREE.CircleGeometry(radius, 32).rotateX(-Math.PI / 2).translate(x, 0.04, z);
      const colors = new Float32Array(pool.getAttribute('position').count * 3);
      colors.set(new THREE.Color('#ffd27a').toArray(), 0);
      pool.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      return pool;
    }),
  );
}

function house(id: HouseId, w: number, d: number): { solid: THREE.Mesh; windows: THREE.BufferGeometry } {
  const { wall, roof: tiles, door } = HOUSE_COLORS[id];
  const s = new Shaper<'solid' | 'windows'>();
  const front = d / 2;
  s.add('solid', block(w, 2.1, d), wall, { at: [0, 1.05, 0] });
  s.add('solid', block(w + 0.1, 0.25, d + 0.1), '#c9b79c', { at: [0, 0.12, 0] });
  s.add('solid', roof(w + 0.9, 1.6, d + 0.7), tiles, { at: [0, 2.05, 0] });
  s.add('solid', block(0.45, 0.9, 0.45), '#c96f4a', { at: [w * 0.28, 3, -0.6] });
  s.add('solid', block(0.9, 1.5, 0.08), door, { at: [0, 0.8, front + 0.03] });
  s.add('solid', new THREE.CylinderGeometry(0.45, 0.45, 0.08, 18), door, { at: [0, 1.5, front + 0.03], turn: [Math.PI / 2, 0, 0] });
  s.add('solid', ball(0.055, 8), '#ffc93c', { at: [0.28, 0.85, front + 0.1] });
  for (const x of [-w * 0.32, w * 0.32]) {
    s.add('solid', block(0.95, 0.95, 0.08), CREAM, { at: [x, 1.2, front + 0.01] });
    s.add('solid', block(1, 0.22, 0.24), DARK_WOOD, { at: [x, 0.62, front + 0.12] });
    for (let i = -1; i <= 1; i++) s.add('solid', ball(0.11, 8), ['#ff8fab', '#ffd93d', '#e4572e'][i + 1]!, { at: [x + i * 0.28, 0.8, front + 0.14] });
    s.add('windows', block(0.75, 0.75, 0.06), GLASS, { at: [x, 1.2, front + 0.04] });
    s.add('solid', block(0.06, 0.75, 0.04), CREAM, { at: [x, 1.2, front + 0.09] });
    s.add('solid', block(0.75, 0.06, 0.04), CREAM, { at: [x, 1.2, front + 0.09] });
  }
  return { solid: s.mesh('solid'), windows: s.geometry('windows') };
}

/** A door in the middle of a front, with a step before it. */
function frontDoor(add: AddPart, front: number, color: string): void {
  add(block(1.2, 1.78, 0.06), CREAM, [0, 0.89, front + 0.02]);
  add(block(0.98, 1.66, 0.08), color, [0, 0.84, front + 0.04]);
  add(block(0.6, 0.5, 0.04), GLASS, [0, 1.25, front + 0.08]);
  add(ball(0.055, 8), '#ffc93c', [0.36, 0.82, front + 0.12]);
  add(block(1.4, 0.1, 0.4), '#d9cdb4', [0, 0.05, front + 0.2]);
}

function shopMesh(): THREE.Mesh {
  const s = new Shaper<'shop'>();
  const add: AddPart = (shape, color, at, turn) => s.add('shop', shape, color, { at, turn });
  const { w, d } = SHOP;
  const front = d / 2 - 0.4;
  add(block(w, 2.5, d - 0.4), CREAM, [0, 1.25, -0.2]);
  add(block(w + 0.3, 0.3, d), '#2a9d8f', [0, 2.6, -0.2]);
  frontDoor(add, front, '#e4572e');
  for (let i = 0; i < 8; i++) add(block(w / 8, 0.09, 1.7), i % 2 ? '#ffffff' : '#e4572e', [-w / 2 + (i + 0.5) * (w / 8), 2.12, front + 0.35], [0.42, 0, 0]);
  for (const x of [-1.9, 1.9]) {
    add(block(1.7, 0.95, 0.06), WOOD, [x, 1.32, front + 0.02]);
    add(block(1.52, 0.78, 0.06), GLASS, [x, 1.32, front + 0.04]);
    add(block(0.05, 0.78, 0.04), WOOD, [x, 1.32, front + 0.08]);
  }
  // Crates with vegetables under the windows.
  for (let i = 0; i < 4; i++) {
    const x = [-2.35, -1.45, 1.45, 2.35][i]!;
    add(block(0.8, 0.4, 0.4), DARK_WOOD, [x, 0.2, front + 0.22]);
    for (let j = 0; j < 5; j++) add(ball(0.12, 8), ['#f58220', '#ffd02e', '#e63946', '#f7821b'][i]!, [x - 0.25 + (j % 3) * 0.25, 0.46, front + 0.14 + Math.floor(j / 3) * 0.18]);
  }
  // A big coin above the roof says "shop" without words.
  add(new THREE.CylinderGeometry(0.6, 0.6, 0.14, 24), '#ffc93c', [0, 3.35, 0.3], [Math.PI / 2, 0, 0]);
  add(ring(0.5, 0.05), '#e09f1f', [0, 3.35, 0.38]);
  add(star(0.32), '#fff3b0', [0, 3.35, 0.37]);
  return s.mesh('shop');
}

export function treeShape(kind: number): THREE.BufferGeometry {
  const s = new Shaper<'t'>().add('t', tube(0.16, 0.26, 1.2, 9), DARK_WOOD, { at: [0, 0.6, 0] });
  if (kind === 0) {
    s.add('t', ball(0.95, 12), '#5fae4b', { at: [0, 1.95, 0] });
    s.add('t', ball(0.65, 10), '#74c25a', { at: [0.5, 2.35, 0.25] });
    s.add('t', ball(0.6, 10), '#4f9a40', { at: [-0.55, 1.75, 0.2] });
  } else for (let i = 0; i < 3; i++) s.add('t', cone(1.05 - i * 0.24, 1.15, 12), ['#3f8f4a', '#4a9f54', '#59b062'][i]!, { at: [0, 1.45 + i * 0.65, 0] });
  return s.geometry('t');
}

/** Blossom places on the Idea Tree, in the order of IDEAS. */
export const BLOSSOMS: Record<IdeaId, Triple> = {
  sunflower: [-0.95, 2.25, 1.35],
  bigCan: [0.95, 2.25, 1.35],
  strawberry: [-1.55, 3.0, 1.0],
  bigField: [-0.55, 3.15, 1.4],
  wideField: [0, 2.45, 1.5],
  hugeField: [1.95, 2.4, 0.75],
  seedBag: [0.45, 3.2, 1.4],
  sprinkler: [1.55, 3.0, 1.0],
  tomato: [-1.05, 3.85, 0.85],
  pumpkin: [0, 4.05, 0.95],
  watermelon: [1.05, 3.85, 0.85],
  bakery: [-1.95, 2.4, 0.75],
  leftRoom: [-2.15, 3.0, 0.3],
  rightRoom: [2.15, 3.0, 0.3],
  beachPath: [-1.75, 3.55, 0.5],
  museum: [1.75, 3.55, 0.5],
  flowerShop: [-1.4, 4.4, 0.45],
  school: [1.4, 4.4, 0.45],
  forestPath: [-0.5, 4.6, 0.6],
  mountainPath: [0.5, 4.6, 0.6],
  workshop: [0, 3.55, 1.3],
  crystalHall: [-0.95, 4.85, 0.1],
  ancientHall: [0.95, 4.85, 0.1],
  cableCar: [0, 4.95, 0.35],
  boat: [2.05, 3.6, 0.1],
};
const BLOSSOM_COLORS: Record<IdeaId, string> = {
  sunflower: '#ffd02e', bigCan: '#4cc9f0', strawberry: '#e63946', bigField: '#c98a4b', wideField: '#b3743c', hugeField: '#95592b',
  seedBag: '#ff8fab', sprinkler: '#5ad1c8', tomato: '#e23b2e', pumpkin: '#f7821b', watermelon: '#3f8f3a', bakery: '#d9924a', leftRoom: '#6fb7ff', rightRoom: '#ff8fd0', beachPath: '#3fd0e0', museum: '#e8d6a8', flowerShop: '#ff9ecb', school: '#5b7fd0', forestPath: '#4aa35a', mountainPath: '#9fb0c4', workshop: '#e07a3f', crystalHall: '#a06ee0', ancientHall: '#d9c39a', cableCar: '#d8f3ff', boat: '#ff6f61',
};

function ideaTreeMesh(): THREE.Mesh {
  const s = new Shaper<'t'>();
  s.add('t', tube(0.4, 0.75, 2, 12), DARK_WOOD, { at: [0, 1, 0] });
  for (const side of [-1, 1]) s.add('t', pill(0.16, 1), DARK_WOOD, { at: [side * 0.6, 1.9, 0.2], turn: [0, 0, -side * 0.9] });
  for (const [x, y, z, r, c] of [
    [0, 3.2, 0, 1.4, '#7cc96a'], [-1.2, 2.8, 0, 1.05, '#6bbb5b'], [1.2, 2.8, 0, 1.05, '#6bbb5b'],
    [-0.7, 3.9, -0.1, 0.95, '#8ad678'], [0.7, 3.9, -0.1, 0.95, '#8ad678'],
  ] as const) s.add('t', ball(r, 16), c, { at: [x, y, z] });
  return s.mesh('t');
}

function furniture(): THREE.Mesh {
  const s = new Shaper<'f'>();
  const at = (p: { x: number; z: number }, x: number, y: number, z: number): Triple => [p.x + x, y, p.z + z];
  // The chest for sharing, beside the front door.
  const { crate, chest } = PLACES;
  s.add('f', block(0.95, 0.42, 0.62), '#a86f3f', { at: at(chest, 0, 0.23, 0) });
  s.add('f', new THREE.CylinderGeometry(0.31, 0.31, 0.95, 16, 1, false, 0, Math.PI), '#8a5a35', { at: at(chest, 0, 0.44, 0), turn: [0, 0, Math.PI / 2] });
  for (const x of [-0.36, 0.36]) s.add('f', block(0.09, 0.44, 0.66), '#ffc93c', { at: at(chest, x, 0.23, 0) });
  s.add('f', block(0.99, 0.06, 0.66), '#ffc93c', { at: at(chest, 0, 0.44, 0) });
  s.add('f', block(0.18, 0.2, 0.06), '#ffdf70', { at: at(chest, 0, 0.4, 0.34) });
  for (const [y, w] of [[0.12, 1.1], [0.36, 1.1], [0.6, 1.1]] as const) {
    s.add('f', block(w, 0.18, 0.08), WOOD, { at: at(crate, 0, y, 0.4) });
    s.add('f', block(w, 0.18, 0.08), WOOD, { at: at(crate, 0, y, -0.4) });
    for (const x of [-0.5, 0.5]) s.add('f', block(0.08, 0.18, 0.8), WOOD, { at: at(crate, x, y, 0) });
  }
  s.add('f', block(1, 0.08, 0.75), DARK_WOOD, { at: at(crate, 0, 0.06, 0) });
  s.add('f', tube(0.04, 0.04, 1.5, 8), DARK_WOOD, { at: at(crate, 0.5, 0.75, -0.4) });
  s.add('f', new THREE.CylinderGeometry(0.28, 0.28, 0.08, 20), '#ffc93c', { at: at(crate, 0.5, 1.6, -0.36), turn: [Math.PI / 2, 0, 0] });
  s.add('f', ring(0.23, 0.025), '#e09f1f', { at: at(crate, 0.5, 1.6, -0.31) });
  const mesh = s.mesh('f');
  mesh.receiveShadow = true;
  return mesh;
}

/** A little barn with a paw above its counter; the shutter is separate, for as long as it is closed. */
function animalStoreMesh(): { solid: THREE.Mesh; shutter: THREE.Mesh } {
  const s = new Shaper<'solid' | 'shutter'>();
  const { w, d } = ANIMAL_STORE;
  const front = d / 2 - 0.8;
  s.add('solid', block(w, 2.1, d - 0.8), '#d9694f', { at: [0, 1.05, -0.4] });
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) s.add('solid', block(0.24, 2.1, 0.12), CREAM, { at: [x, 1.05, front + 0.03] });
  s.add('solid', block(w, 0.22, 0.12), CREAM, { at: [0, 2.05, front + 0.03] });
  s.add('solid', roof(w + 0.7, 1.5, d), '#7d4f2b', { at: [0, 2.1, -0.25] });
  s.add('solid', block(w - 1.3, 1.05, 0.06), '#5b3a22', { at: [0, 1.4, front + 0.02] });
  s.add('solid', block(w - 1, 0.85, 0.55), WOOD, { at: [0, 0.43, front + 0.4] });
  s.add('solid', block(w - 0.8, 0.09, 0.7), '#c78a52', { at: [0, 0.88, front + 0.4] });
  s.add('solid', new THREE.CylinderGeometry(0.5, 0.5, 0.1, 24), CREAM, { at: [0, 2.75, d / 2 - 0.22], turn: [Math.PI / 2, 0, 0] });
  s.add('solid', ball(0.17, 10), '#d9694f', { at: [0, 2.65, d / 2 - 0.16], size: [1.1, 0.9, 0.3] });
  for (const [x, y] of [[-0.25, 2.83], [-0.09, 2.96], [0.09, 2.96], [0.25, 2.83]] as const) s.add('solid', ball(0.08, 8), '#d9694f', { at: [x, y, d / 2 - 0.16], size: [1, 1.2, 0.4] });
  // Straw bales, and a basket with two eggs.
  for (const [x, y] of [[-1.35, 1.08], [1.45, 1.08]] as const) s.add('solid', tube(0.17, 0.17, 0.5, 12), '#f0c850', { at: [x, y, front + 0.4], turn: [0, 0, Math.PI / 2] });
  s.add('solid', tube(0.24, 0.17, 0.16, 12), DARK_WOOD, { at: [0.35, 1, front + 0.42] });
  for (const x of [0.27, 0.43]) s.add('solid', ball(0.09, 8), '#fff6e4', { at: [x, 1.11, front + 0.42], size: [1, 1.3, 1] });
  s.add('shutter', block(w - 1.3, 1.05, 0.08), '#c78a52', { at: [0, 1.42, front + 0.07] });
  for (let i = -2; i <= 2; i++) s.add('shutter', block(w - 1.3, 0.03, 0.02), DARK_WOOD, { at: [0, 1.42 + i * 0.2, front + 0.12] });
  return { solid: s.mesh('solid'), shutter: s.mesh('shutter') };
}

/** The baker's shop, with a loaf on the roof; `warm` lies on the window sill when something is ready. */
function bakeryMesh(): { solid: THREE.Mesh; windows: THREE.BufferGeometry; warm: THREE.Mesh } {
  const s = new Shaper<'solid' | 'windows' | 'warm'>();
  const { w, d } = BAKERY;
  const front = d / 2 - 0.4;
  const add = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple, size?: Triple) => s.add('solid', shape, color, { at, turn, size });
  add(block(w, 3, d - 0.4), '#ffe9c9', [0, 1.5, -0.2]);
  add(block(w + 0.1, 0.25, d - 0.3), '#c9b79c', [0, 0.12, -0.2]);
  frontDoor(add, front, '#a86f3f');
  add(roof(w + 0.8, 1.5, d), '#b5653a', [0, 2.95, -0.3]);
  add(block(0.6, 1.4, 0.6), '#c96f4a', [w * 0.3, 3.9, -0.9]);
  add(block(0.75, 0.14, 0.75), '#a3563a', [w * 0.3, 4.6, -0.9]);
  for (const x of [-1.6, 1.6]) {
    add(block(1.3, 0.95, 0.06), '#5b3a22', [x, 1.32, front + 0.02]);
    add(block(1.4, 0.08, 0.36), '#c78a52', [x, 0.82, front + 0.16]);
    add(block(1.1, 0.05, 0.12), WOOD, [x, 1.3, front + 0.08]);
    for (let j = 0; j < 3; j++) add(pill(0.09, 0.14), '#d9924a', [x - 0.36 + j * 0.36, 1.42, front + 0.1], [0, 0, Math.PI / 2]);
  }
  for (let i = 0; i < 8; i++) add(block((w - 0.4) / 8, 0.08, 1.1), i % 2 ? '#ffffff' : '#e8a24a', [-(w - 0.4) / 2 + (i + 0.5) * ((w - 0.4) / 8), 2.05, front + 0.35], [0.42, 0, 0]);
  for (const x of [-1.2, 1.2]) {
    add(block(0.8, 0.62, 0.08), CREAM, [x, 2.62, front + 0.01]);
    s.add('windows', block(0.62, 0.45, 0.06), GLASS, { at: [x, 2.62, front + 0.04] });
  }
  // A big loaf says "bakery" without words.
  add(pill(0.36, 0.75), '#d9924a', [0, 3.6, d / 2 - 0.2], [0, 0, Math.PI / 2], [1, 1, 0.75]);
  for (const x of [-0.35, 0, 0.35]) add(pill(0.045, 0.3), '#ffe9c9', [x, 3.72, d / 2 + 0.05], [0, 0, 0.5]);
  s.add('warm', tube(0.42, 0.42, 0.04, 18), '#ffffff', { at: [1.6, 0.88, front + 0.2] });
  s.add('warm', pill(0.17, 0.32), '#e0a052', { at: [1.6, 1.05, front + 0.2], turn: [0, 0, Math.PI / 2] });
  for (const x of [-0.14, 0, 0.14]) s.add('warm', pill(0.025, 0.14), '#fff3dc', { at: [1.6 + x, 1.2, front + 0.22], turn: [0.6, 0, 0.5] });
  return { solid: s.mesh('solid'), windows: s.geometry('windows'), warm: s.mesh('warm') };
}

type AddPart = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple) => void;

/** Pillars, broad steps and a shell above the door. */
function museumMesh(): { solid: THREE.Mesh; windows: THREE.BufferGeometry } {
  const s = new Shaper<'solid' | 'windows'>();
  const { w, d } = MUSEUM;
  const front = d / 2 - 0.9;
  const add: AddPart = (shape, color, at, turn) => s.add('solid', shape, color, { at, turn });
  add(block(w, 0.16, d), '#d9cdb4', [0, 0.08, 0]);
  add(block(w - 0.4, 0.16, d - 0.4), '#e8dcc4', [0, 0.24, -0.1]);
  add(block(w - 0.6, 2.7, d - 1.1), '#fff6e4', [0, 1.6, -0.45]);
  for (const x of [-2.35, -0.95, 0.95, 2.35]) {
    add(tube(0.17, 0.2, 2.3, 14), '#ffffff', [x, 1.5, front + 0.55]);
    add(block(0.5, 0.14, 0.5), '#e8dcc4', [x, 0.4, front + 0.55]);
    add(block(0.5, 0.14, 0.5), '#e8dcc4', [x, 2.7, front + 0.55]);
  }
  add(block(w - 0.2, 0.34, d - 0.5), '#e8dcc4', [0, 2.94, -0.05]);
  add(roof(w + 0.2, 1.15, d - 0.3), '#3a6ea5', [0, 3.1, -0.05]);
  add(roof(w - 0.9, 0.85, 0.1), '#fff6e4', [0, 3.16, d / 2 - 0.2]);
  add(block(1.1, 1.7, 0.1), '#2a9d8f', [0, 1.15, front + 0.03]);
  add(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 20), '#2a9d8f', [0, 2, front + 0.03], [Math.PI / 2, 0, 0]);
  add(ball(0.06, 8), '#ffc93c', [0.32, 1.2, front + 0.12]);
  for (const x of [-1.65, 1.65]) {
    add(block(0.95, 1.3, 0.06), '#e8dcc4', [x, 1.6, front + 0.01]);
    s.add('windows', block(0.75, 1.1, 0.06), GLASS, { at: [x, 1.6, front + 0.04] });
  }
  shellSign(add, 0, 3.45, d / 2 - 0.1);
  return { solid: s.mesh('solid'), windows: s.geometry('windows') };
}

/** Pots, buckets and a striped awning, under a flower as large as a sign. */
function flowerShopMesh(): { solid: THREE.Mesh; windows: THREE.BufferGeometry } {
  const s = new Shaper<'solid' | 'windows'>();
  const { w, d } = FLOWER_SHOP;
  const front = d / 2 - 0.4;
  const add: AddPart = (shape, color, at, turn) => s.add('solid', shape, color, { at, turn });
  add(block(w, 2.5, d - 0.4), '#ffe4ec', [0, 1.25, -0.2]);
  add(block(w + 0.1, 0.25, d - 0.3), '#c9b79c', [0, 0.12, -0.2]);
  add(roof(w + 0.7, 1.4, d - 0.1), '#5aa845', [0, 2.45, -0.35]);
  frontDoor(add, front, '#2a9d8f');
  for (const x of [-1.6, 1.6]) {
    s.add('windows', block(1.2, 0.8, 0.06), GLASS, { at: [x, 1.45, front + 0.03] });
    add(block(0.06, 0.8, 0.05), CREAM, [x, 1.45, front + 0.06]);
    add(block(1.5, 0.4, 0.36), WOOD, [x, 0.2, front + 0.2]);
  }
  const colors = ['#e63946', '#ffd02e', '#3f8efc', '#ff8c2e', '#9b5de5'];
  [...colors, '#ff8fab'].forEach((color, i) => {
    const x = (i < 3 ? -2.05 : 1.15) + (i % 3) * 0.45;
    add(tube(0.15, 0.11, 0.24, 10), i % 2 ? '#8d99ae' : '#c96f4a', [x, 0.52, front + 0.2]);
    for (let j = 0; j < 5; j++) add(ball(0.09, 7), color, [x + Math.sin(j * 1.26) * 0.11, 0.75 + (j % 2) * 0.07, front + 0.2 + Math.cos(j * 1.26) * 0.09]);
  });
  for (let i = 0; i < 8; i++) add(block(w / 8, 0.08, 1), i % 2 ? '#ffffff' : '#ff8fab', [-w / 2 + (i + 0.5) * (w / 8), 2.12, front + 0.35], [0.42, 0, 0]);
  flowerSign(add, 0, 3.05, d / 2 - 0.35, 1.7);
  return { solid: s.mesh('solid'), windows: s.geometry('windows') };
}

function flowerSign(add: AddPart, x: number, y: number, z: number, size = 1): void {
  for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.13 * size, 0.13 * size, 0.07, 14), '#e63946', [x + Math.sin(i * 1.047) * 0.19 * size, y + Math.cos(i * 1.047) * 0.19 * size, z], [Math.PI / 2, 0, 0]);
  add(new THREE.CylinderGeometry(0.12 * size, 0.12 * size, 0.12, 14), '#ffd93d', [x, y, z], [Math.PI / 2, 0, 0]);
}

/** Bricks, a clock and a bell in its little tower. */
function schoolMesh(): { solid: THREE.Mesh; windows: THREE.BufferGeometry } {
  const s = new Shaper<'solid' | 'windows'>();
  const { w, d } = SCHOOL;
  const front = d / 2 - 0.4;
  const add: AddPart = (shape, color, at, turn) => s.add('solid', shape, color, { at, turn });
  add(block(w, 2.5, d - 0.4), '#e08a5f', [0, 1.25, -0.2]);
  add(block(w + 0.1, 0.3, d - 0.3), '#c9b79c', [0, 0.15, -0.2]);
  add(block(w + 0.06, 0.1, d - 0.34), CREAM, [0, 2.42, -0.2]);
  add(roof(w + 0.8, 1.4, d + 0.1), '#3a6ea5', [0, 2.45, -0.2]);
  add(block(1.5, 1.4, 0.3), CREAM, [0, 2.6, front + 0.4]);
  add(roof(1.9, 0.7, 0.9), '#3a6ea5', [0, 3.25, front + 0.2]);
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 22), '#ffffff', [0, 2.7, front + 0.57], [Math.PI / 2, 0, 0]);
  add(ring(0.4, 0.04), '#f3a712', [0, 2.7, front + 0.6]);
  add(block(0.05, 0.26, 0.03), '#5b4636', [0, 2.8, front + 0.63]);
  add(block(0.2, 0.05, 0.03), '#5b4636', [0.08, 2.7, front + 0.63]);
  for (const x of [-0.3, 0.3]) add(block(0.08, 0.6, 0.08), CREAM, [x, 4.05, -0.4]);
  add(cone(0.6, 0.45, 4), '#3a6ea5', [0, 4.55, -0.4], [0, Math.PI / 4, 0]);
  schoolSign(add, 0, 4.08, -0.4);
  for (const x of [-0.27, 0.27]) add(block(0.5, 1.45, 0.08), '#2a9d8f', [x, 0.85, front + 0.04]);
  for (const x of [-0.08, 0.08]) add(ball(0.045, 8), '#ffc93c', [x, 0.9, front + 0.11]);
  add(block(1.5, 0.12, 0.6), '#d9cdb4', [0, 0.06, front + 0.3]);
  for (const x of [-1.75, 1.75]) {
    add(block(1.25, 1.15, 0.08), CREAM, [x, 1.35, front + 0.01]);
    s.add('windows', block(1.05, 0.95, 0.06), GLASS, { at: [x, 1.35, front + 0.04] });
    add(block(0.06, 0.95, 0.04), CREAM, [x, 1.35, front + 0.09]);
    add(block(1.05, 0.06, 0.04), CREAM, [x, 1.35, front + 0.09]);
  }
  return { solid: s.mesh('solid'), windows: s.geometry('windows') };
}

/** Stone walls, a chimney and the smith's tools. */
function workshopMesh(): { solid: THREE.Mesh; windows: THREE.BufferGeometry } {
  const s = new Shaper<'solid' | 'windows'>();
  const { w, d } = WORKSHOP;
  const front = d / 2 - 0.4;
  const add: AddPart = (shape, color, at, turn) => s.add('solid', shape, color, { at, turn });
  add(block(w, 2.4, d - 0.4), '#b4bec9', [0, 1.2, -0.2]);
  for (let i = 0; i < 22; i++) add(block(0.42, 0.22, 0.04), i % 2 ? '#a3adb8' : '#c6ced7', [-w / 2 + 0.35 + ((i * 1.13) % (w - 0.7)), 0.25 + (i % 7) * 0.32, front + 0.01]);
  add(roof(w + 0.7, 1.35, d - 0.1), '#c65f3a', [0, 2.35, -0.3]);
  add(block(0.75, 1.7, 0.75), '#8d97a3', [-w * 0.3, 3.3, -0.8]);
  add(block(0.92, 0.16, 0.92), '#6b7583', [-w * 0.3, 4.2, -0.8]);
  frontDoor(add, front, '#8a4f3a');
  add(block(1.3, 0.95, 0.06), DARK_WOOD, [-1.6, 1.3, front + 0.02]);
  s.add('windows', block(1.1, 0.75, 0.06), GLASS, { at: [-1.6, 1.3, front + 0.05] });
  // Tools on the wall.
  add(block(1.5, 0.08, 0.1), DARK_WOOD, [1.6, 1.75, front + 0.05]);
  for (const [i, color] of ['#8d99ae', '#5c6b7a', '#8d99ae'].entries()) {
    add(tube(0.03, 0.03, 0.6, 7), WOOD, [1.15 + i * 0.45, 1.42, front + 0.1]);
    add(block(0.24, 0.13, 0.08), color, [1.15 + i * 0.45, 1.16, front + 0.1]);
  }
  // A bucket and a pile of logs.
  add(tube(0.2, 0.15, 0.32, 12), '#3a7fe0', [-1.6, 0.16, front + 0.25]);
  for (let i = 0; i < 6; i++) {
    const at: Triple = [1.6 + (i < 3 ? i * 0.27 : i < 5 ? (i - 3) * 0.27 + 0.135 : 0.27), 0.14 + (i < 3 ? 0 : i < 5 ? 0.23 : 0.46), front + 0.25];
    add(tube(0.135, 0.135, 0.4, 10), WOOD, at, [Math.PI / 2, 0, 0]);
    add(tube(0.1, 0.1, 0.41, 10), '#e5bd86', at, [Math.PI / 2, 0, 0]);
  }
  hammerSign(add, 0, 2.95, d / 2 - 0.3);
  return { solid: s.mesh('solid'), windows: s.geometry('windows') };
}

function hammerSign(add: AddPart, x: number, y: number, z: number): void {
  add(tube(0.045, 0.05, 0.68, 8), WOOD, [x - 0.06, y - 0.08, z], [0, 0, -0.7]);
  add(block(0.42, 0.22, 0.14), '#5c6b7a', [x + 0.16, y + 0.18, z + 0.01], [0, 0, -0.7]);
}

function schoolSign(add: AddPart, x: number, y: number, z: number): void {
  add(tube(0.09, 0.2, 0.3, 14), '#f3b21a', [x, y, z]);
  add(ball(0.09, 10), '#f3b21a', [x, y + 0.15, z]);
  add(ball(0.05, 8), '#5b4636', [x, y - 0.18, z]);
}

/** A scallop, as large as a sign. */
function shellSign(add: AddPart, x: number, y: number, z: number): void {
  for (let i = -3; i <= 3; i++) add(pill(0.055, 0.3), i % 2 ? '#ffc2b3' : '#ff9f8a', [x + Math.sin(i * 0.32) * 0.2, y - 0.14 + Math.cos(i * 0.32) * 0.2, z], [0, 0, -i * 0.32]);
  add(block(0.26, 0.1, 0.1), '#e0745f', [x, y - 0.18, z + 0.01]);
}

function loafSign(add: AddPart, x: number, y: number, z: number): void {
  add(pill(0.2, 0.42), '#d9924a', [x, y, z], [0, 0, Math.PI / 2]);
  for (const dx of [-0.18, 0, 0.18]) add(pill(0.03, 0.16), '#ffe9c9', [x + dx, y + 0.07, z + 0.19], [0, 0, 0.5]);
}

/** The arch to the beach, with sand on the way out. */
function beachGateMesh(): THREE.Mesh {
  const s = new Shaper<'g'>();
  const { x, z } = PLACES.beachGate;
  beachArch((shape, color, at, turn, size) => s.add('g', shape, color, { at: [x + at[0], at[1], z + 0.7 + at[2]], turn, size }));
  s.add('g', new THREE.PlaneGeometry(2.2, 9).rotateX(-Math.PI / 2), '#f3e0b0', { at: [x, 0.016, z + 2.6] });
  s.add('g', new THREE.CircleGeometry(1.1, 20), '#f3e0b0', { at: [x, 0.015, z - 1.9], turn: [-Math.PI / 2, 0, 0] });
  const mesh = s.mesh('g');
  mesh.receiveShadow = true;
  return mesh;
}

/** The arch to the forest, in the hedge on the left. */
function forestGateMesh(): THREE.Mesh {
  const s = new Shaper<'g'>();
  const { x, z } = PLACES.forestGate;
  forestArch((shape, color, at, turn, size) => s.add('g', shape, color, { at: [x - 0.7 + at[0], at[1], z + at[2]], turn, size }));
  for (let i = 0; i < 9; i++) s.add('g', new THREE.CircleGeometry(0.85 + (i % 3) * 0.1, 14), '#cfae78', { at: [x + 1.6 - i * 0.8, 0.016 + (i % 2) * 0.001, z + Math.sin(i) * 0.12], turn: [-Math.PI / 2, 0, 0] });
  const mesh = s.mesh('g');
  mesh.receiveShadow = true;
  return mesh;
}

/** The arch to the mountains, in the hedge at the back. */
function mountainGateMesh(): THREE.Mesh {
  const s = new Shaper<'g'>();
  const { x, z } = PLACES.mountainGate;
  mountainArch((shape, color, at, turn, size) => s.add('g', shape, color, { at: [x + at[0], at[1], z - 0.7 + at[2]], turn, size }));
  for (let i = 0; i < 9; i++) s.add('g', new THREE.CircleGeometry(0.85 + (i % 3) * 0.1, 14), '#d8d0bd', { at: [x + Math.sin(i) * 0.12, 0.016 + (i % 2) * 0.001, z + 1.6 - i * 0.8], turn: [-Math.PI / 2, 0, 0] });
  const mesh = s.mesh('g');
  mesh.receiveShadow = true;
  return mesh;
}

/** The gate to the farms, in the hedge on the right. It is open from the start. */
function farmGateMesh(): THREE.Mesh {
  const s = new Shaper<'g'>();
  const { x, z } = PLACES.farmGate;
  farmArch((shape, color, at, turn, size) => s.add('g', shape, color, { at: [x + 0.7 + at[0], at[1], z + at[2]], turn, size }), 'z');
  for (let i = 0; i < 11; i++) s.add('g', new THREE.CircleGeometry(0.85 + (i % 3) * 0.1, 14), '#ecd3a0', { at: [x - 3.2 + i * 0.8, 0.016 + (i % 2) * 0.001, z - 1.4 * Math.max(0, 1 - i / 4)], turn: [-Math.PI / 2, 0, 0] });
  const mesh = s.mesh('g');
  mesh.receiveShadow = true;
  return mesh;
}

/** Where something will be built: planks, bricks and a sign that says what. */
function buildingSite({ w, d }: { w: number; d: number }, sign: (add: AddPart, x: number, y: number, z: number) => void): THREE.Mesh {
  const s = new Shaper<'site'>();
  const add: AddPart = (shape, color, at, turn) => s.add('site', shape, color, { at, turn });
  add(block(w, 0.14, d), '#c9b79c', [0, 0.07, 0]);
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) add(block(0.16, 1.1, 0.16), WOOD, [x, 0.55, z]);
  for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) add(block(w, 0.12, 0.08), '#dba768', [0, 0.85, z]);
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) add(block(0.08, 0.12, d), '#dba768', [x, 0.85, 0]);
  for (let i = 0; i < 4; i++) add(block(1.7, 0.12, 0.3), i % 2 ? '#dba768' : '#c98a4b', [-1.2, 0.2 + i * 0.12, -0.3], [0, i * 0.12, 0]);
  for (let i = 0; i < 9; i++) add(block(0.4, 0.2, 0.22), '#c96f4a', [0.8 + (i % 3) * 0.44, 0.25 + Math.floor(i / 3) * 0.21, -0.4]);
  add(tube(0.06, 0.07, 1.7, 8), DARK_WOOD, [0, 0.85, d / 2 + 0.05]);
  add(block(1.5, 0.95, 0.1), CREAM, [0, 1.65, d / 2 + 0.1]);
  sign(add, 0, 1.65, d / 2 + 0.17);
  return s.mesh('site');
}

/** The gardener's cart, full of things for the garden. */
function decoCartMesh(): THREE.Mesh {
  const s = new Shaper<'cart'>();
  const add = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple) => s.add('cart', shape, color, { at, turn });
  add(block(2, 0.5, 0.8), WOOD, [0, 0.62, 0]);
  add(block(2.1, 0.08, 0.92), '#c78a52', [0, 0.9, 0]);
  for (const x of [-0.62, 0.62]) {
    add(ring(0.3, 0.05), DARK_WOOD, [x, 0.33, 0.44]);
    add(ball(0.08, 8), '#ffc93c', [x, 0.33, 0.46]);
    for (let i = 0; i < 3; i++) add(block(0.56, 0.04, 0.03), DARK_WOOD, [x, 0.33, 0.44], [0, 0, (i * Math.PI) / 3]);
  }
  for (const x of [-0.95, 0.95]) for (const z of [-0.36, 0.36]) add(tube(0.035, 0.035, 1.15, 8), DARK_WOOD, [x, 1.5, z]);
  for (let i = 0; i < 8; i++) add(block(0.29, 0.07, 1.15), i % 2 ? '#ffffff' : '#5aa845', [-1.015 + i * 0.29, 2.1, 0.05], [0.22, 0, 0]);
  ['#e4572e', '#ffd93d', '#b79cff'].forEach((color, i) => {
    const x = -0.72 + i * 0.36;
    add(tube(0.12, 0.09, 0.18, 10), '#c96f4a', [x, 1.03, 0.2]);
    for (let j = 0; j < 4; j++) add(ball(0.07, 8), color, [x + Math.sin(j * 1.6) * 0.07, 1.22 + (j % 2) * 0.05, 0.2 + Math.cos(j * 1.6) * 0.07]);
  });
  add(cone(0.13, 0.32, 10), '#e4572e', [0.42, 1.32, 0.16]);
  add(ball(0.12, 10), '#f6cba6', [0.42, 1.1, 0.16]);
  add(block(0.2, 0.22, 0.2), '#ffe08a', [0.76, 1.06, 0.18]);
  add(cone(0.19, 0.14, 4), '#4a5568', [0.76, 1.24, 0.18], [0, Math.PI / 4, 0]);
  return s.mesh('cart');
}

/** Everything flat: grass, paths, pond. */
function ground(): THREE.Group {
  const group = new THREE.Group();
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(140, 140).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8fcf6b', roughness: 1 }));
  const s = new Shaper<'flat'>();
  const path = '#ecd3a0';
  SPOTS.forEach((from, i) => {
    s.add('flat', new THREE.CircleGeometry(PATH_WIDTH / 2, 24), path, { at: [from.x, 0.012, from.z], turn: [-Math.PI / 2, 0, 0] });
    for (const n of from.next) {
      if (n < i) continue;
      const to = SPOTS[n]!;
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      const plank = new THREE.PlaneGeometry(PATH_WIDTH, length).rotateX(-Math.PI / 2).rotateY(Math.atan2(to.x - from.x, to.z - from.z));
      s.add('flat', plank, path, { at: [(from.x + to.x) / 2, 0.012, (from.z + to.z) / 2] });
    }
  });
  s.add('flat', new THREE.CircleGeometry(POND.r + 0.25, 32), '#f1dfb4', { at: [POND.x, 0.014, POND.z], turn: [-Math.PI / 2, 0, 0] });
  s.add('flat', new THREE.CircleGeometry(POND.r - 0.1, 32), '#5cc4e8', { at: [POND.x, 0.02, POND.z], turn: [-Math.PI / 2, 0, 0] });
  for (const [x, z, r] of [[-1, 0.8, 0.4], [0.9, -0.7, 0.32], [0.3, 1.5, 0.26]] as const)
    s.add('flat', new THREE.CircleGeometry(r, 16, 0.4, 5.6), '#5aa845', { at: [POND.x + x, 0.03, POND.z + z], turn: [-Math.PI / 2, 0, 0] });
  for (let i = 0; i < 140; i++) {
    const a = i * 2.399;
    const r = 3 + Math.sqrt(i / 140) * 28;
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    s.add('flat', new THREE.CircleGeometry(0.4 + (i % 5) * 0.16, 9), i % 3 ? '#86c863' : '#9ad877', { at: [x, 0.006, z], turn: [-Math.PI / 2, 0, 0] });
  }
  const flat = s.mesh('flat');
  flat.castShadow = false;
  for (const mesh of [grass, flat]) mesh.receiveShadow = true;
  group.add(grass, flat);
  return group;
}

/** The hedge has parts that make way for the gates to the beach, the forest and the mountains. */
function hedgeAndFlowers(): { hedge: THREE.Mesh; closed: THREE.Mesh; west: THREE.Mesh; north: THREE.Mesh } {
  const s = new Shaper<'h' | 'closed' | 'west' | 'north'>();
  const edge = BOUND + 0.7;
  for (let i = 0; i <= 34; i++) {
    const p = -edge + (i / 34) * edge * 2;
    const r = 0.95 + (i % 3) * 0.12;
    const c = ['#4f9a40', '#5aa84a', '#478f3b'][i % 3]!;
    for (const [x, z] of [[p, -edge], [p, edge], [-edge, p], [edge, p]] as const) if (!(x === edge && Math.abs(z - PLACES.farmGate.z) < 2)) s.add(z === edge && Math.abs(x - PLACES.beachGate.x) < 2 ? 'closed' : x === -edge && Math.abs(z - PLACES.forestGate.z) < 2 ? 'west' : z === -edge && Math.abs(x - PLACES.mountainGate.x) < 2 ? 'north' : 'h', ball(r, 9), c, { at: [x, 0.45, z], size: [1, 0.95, 1] });
  }
  const field = fieldFor(FIELD_IDEAS).map(tileCenter);
  const colors = ['#ff8fab', '#ffd93d', '#ffffff', '#b79cff'];
  for (let i = 0; i < 130; i++) {
    const a = i * 2.399;
    const r = 8 + (i / 130) * 17;
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    const taken = [...HOUSES, SHOP, ANIMAL_STORE, BAKERY, MUSEUM, FLOWER_SHOP, SCHOOL, WORKSHOP, DECO_CART].some((b) => Math.abs(x - b.x) < b.w / 2 + 0.4 && Math.abs(z - b.z) < b.d / 2 + 0.6);
    if (taken || Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.4 || Math.abs(x) > BOUND - 1 || Math.abs(z) > BOUND - 1) continue;
    if (field.some((c) => Math.abs(x - c.x) < TILE && Math.abs(z - c.z) < TILE) || pathDistance(x, z) < PATH_WIDTH / 2 + 0.2) continue;
    s.add('h', tube(0.015, 0.015, 0.22, 5), '#5aa845', { at: [x, 0.11, z] });
    s.add('h', ball(0.09, 7), colors[i % 4]!, { at: [x, 0.24, z], size: [1, 0.6, 1] });
  }
  const [hedge, closed, west, north] = [s.mesh('h'), s.mesh('closed'), s.mesh('west'), s.mesh('north')];
  hedge.receiveShadow = closed.receiveShadow = west.receiveShadow = north.receiveShadow = true;
  return { hedge, closed, west, north };
}

/** A building that starts as a building site. */
interface Workplace {
  solid: THREE.Mesh;
  panes: THREE.Mesh;
  site: THREE.Mesh;
}

/** The village without people and crops. */
export class Props {
  readonly group = new THREE.Group();
  readonly occluders: Occluder[] = [];
  private readonly lit = new THREE.MeshBasicMaterial({ color: '#ffe08a' });
  private readonly unlit = new THREE.MeshStandardMaterial({ color: GLASS, roughness: 0.3 });
  private readonly bulbOff = new THREE.MeshStandardMaterial({ color: '#fff6df' });
  private readonly windows = new Map<HouseId, THREE.Mesh>();
  private readonly bulbs: THREE.Mesh;
  private readonly glow: THREE.Mesh;
  private readonly blossoms: THREE.InstancedMesh;
  private readonly shutter: THREE.Mesh;
  private readonly wardrobe = new Wardrobe();
  private readonly bakery: { solid: THREE.Mesh; panes: THREE.Mesh; warm: THREE.Mesh; site: THREE.Mesh };
  private readonly museum: { solid: THREE.Mesh; panes: THREE.Mesh; site: THREE.Mesh };
  private readonly flowerShop: Workplace;
  private readonly school: Workplace;
  private readonly workshop: Workplace;
  private readonly beach = { closed: new THREE.Mesh(), gate: beachGateMesh() };
  private readonly forest = { closed: new THREE.Mesh(), gate: forestGateMesh() };
  private readonly mountains = { closed: new THREE.Mesh(), gate: mountainGateMesh() };

  constructor() {
    const { hedge, closed, west, north } = hedgeAndFlowers();
    this.mountains.closed = north;
    this.beach.closed = closed;
    this.forest.closed = west;
    const land = ground();
    const farms = farmGateMesh();
    this.group.add(farms, land, hedge, closed, west, north, this.beach.gate, this.forest.gate, this.mountains.gate, furniture());
    this.wardrobe.add('plants', farms, land, hedge, closed, west, north, this.beach.gate, this.forest.gate, this.mountains.gate);
    for (const { id, x, z, w, d } of HOUSES) {
      const { solid, windows } = house(id, w, d);
      const panes = new THREE.Mesh(windows, this.unlit);
      solid.add(panes);
      this.windows.set(id, panes);
      this.addOccluder(solid, x, z, w / 2 + 0.4, d / 2, 3.6);
    }
    this.addOccluder(shopMesh(), SHOP.x, SHOP.z, SHOP.w / 2, SHOP.d / 2, 3.4);
    this.addOccluder(decoCartMesh(), DECO_CART.x, DECO_CART.z, DECO_CART.w / 2, DECO_CART.d / 2, 2.6);
    const bakery = bakeryMesh();
    this.bakery = { ...bakery, panes: new THREE.Mesh(bakery.windows, this.unlit), site: buildingSite(BAKERY, loafSign) };
    bakery.solid.add(this.bakery.panes, bakery.warm);
    this.addOccluder(bakery.solid, BAKERY.x, BAKERY.z, BAKERY.w / 2, BAKERY.d / 2, 4.6);
    this.bakery.site.position.set(BAKERY.x, 0, BAKERY.z);
    this.bakery.site.receiveShadow = true;
    this.group.add(this.bakery.site);
    const museum = museumMesh();
    this.museum = { solid: museum.solid, panes: new THREE.Mesh(museum.windows, this.unlit), site: buildingSite(MUSEUM, shellSign) };
    museum.solid.add(this.museum.panes);
    this.addOccluder(museum.solid, MUSEUM.x, MUSEUM.z, MUSEUM.w / 2, MUSEUM.d / 2, 4.2);
    this.museum.site.position.set(MUSEUM.x, 0, MUSEUM.z);
    this.museum.site.receiveShadow = true;
    this.group.add(this.museum.site);
    this.flowerShop = this.addWorkplace(flowerShopMesh(), FLOWER_SHOP, 4, flowerSign);
    this.school = this.addWorkplace(schoolMesh(), SCHOOL, 4.8, schoolSign);
    this.workshop = this.addWorkplace(workshopMesh(), WORKSHOP, 4.4, hammerSign);
    const store = animalStoreMesh();
    this.shutter = store.shutter;
    store.solid.add(store.shutter);
    this.addOccluder(store.solid, ANIMAL_STORE.x, ANIMAL_STORE.z, ANIMAL_STORE.w / 2, ANIMAL_STORE.d / 2, 4.4);
    // Not the Idea Tree: its blossoms tell something.
    this.wardrobe.add('building', ...this.occluders.map((o) => o.mesh));
    this.addOccluder(ideaTreeMesh(), PLACES.ideaTree.x, PLACES.ideaTree.z, 2.1, 1, 4.6);
    const shapes = [treeShape(0), treeShape(1)];
    const crowds = shapes.map((shape) => {
      const group = new THREE.InstancedMesh(shape, paint, TREES.length);
      group.count = 0;
      group.castShadow = group.receiveShadow = true;
      return group;
    });
    TREES.forEach((tree, i) => {
      const mesh = new THREE.Mesh(shapes[i % 2], paint);
      mesh.castShadow = true;
      mesh.scale.setScalar(1 + (i % 3) * 0.12);
      this.addOccluder(mesh, tree.x, tree.z, 0.9, 0.6, 3.1);
      mesh.updateMatrix();
      mesh.visible = false;
      const group = crowds[i % 2]!;
      group.setMatrixAt(group.count, mesh.matrix);
      this.occluders.at(-1)!.crowd = { mesh: group, index: group.count++, matrix: mesh.matrix.clone() };
    });
    for (const group of crowds) group.computeBoundingSphere();
    this.group.add(...crowds);

    const forest = new THREE.InstancedMesh(shapes[1]!, paint, 110);
    const at = new THREE.Object3D();
    for (let i = 0; i < 110; i++) {
      const side = i % 4;
      const along = -40 + ((i * 7.3) % 80);
      const away = 27.5 + ((i * 3.7) % 9);
      at.position.set(side < 2 ? along : side === 2 ? away : -away, 0, side === 0 ? -away : side === 1 ? away + 4 : along);
      at.scale.setScalar(1.1 + ((i * 1.3) % 0.8));
      at.updateMatrix();
      forest.setMatrixAt(i, at.matrix);
    }
    forest.computeBoundingSphere();
    this.group.add(forest);
    this.wardrobe.add('plants', ...crowds, forest);

    const lamp = new Shaper<'post' | 'bulb'>();
    for (const [x, z] of LAMPS) {
      lamp.add('post', tube(0.05, 0.08, 1.9, 8), '#4a5568', { at: [x, 0.95, z] });
      lamp.add('post', cone(0.24, 0.2, 10), '#4a5568', { at: [x, 2.25, z] });
      lamp.add('bulb', ball(0.17, 12), '#ffffff', { at: [x, 2.02, z] });
    }
    this.bulbs = new THREE.Mesh(lamp.geometry('bulb'), this.bulbOff);
    this.glow = new THREE.Mesh(
      glowPools([
        ...LAMPS.map(([x, z]) => [x, z, 3.4] as [number, number, number]),
        ...HOUSES.filter((h) => h.id !== 'newcomer').map((h) => [h.x, h.z + h.d / 2 + 0.6, 2.6] as [number, number, number]),
        [BAKERY.x, BAKERY.z + BAKERY.d / 2 + 0.6, 2.6],
        ...[MUSEUM, FLOWER_SHOP, SCHOOL, WORKSHOP].map((b) => [b.x, b.z + b.d / 2 + 0.6, 2.6] as [number, number, number]),
      ]),
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.group.add(lamp.mesh('post'), this.bulbs, this.glow);

    const flower = new Shaper<'b'>().add('b', ball(0.13, 10), '#ffffff', { at: [0, 0, 0.06] });
    for (let i = 0; i < 6; i++) flower.add('b', ball(0.16, 8), '#e8e8e8', { at: [Math.sin((i * Math.PI) / 3) * 0.2, Math.cos((i * Math.PI) / 3) * 0.2, 0], size: [1, 1, 0.5] });
    this.blossoms = new THREE.InstancedMesh(flower.geometry('b'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), IDEAS.length);
    this.blossoms.position.set(PLACES.ideaTree.x, 0, PLACES.ideaTree.z);
    this.group.add(this.blossoms);
  }

  private addWorkplace({ solid, windows }: { solid: THREE.Mesh; windows: THREE.BufferGeometry }, place: { x: number; z: number; w: number; d: number }, height: number, sign: Parameters<typeof buildingSite>[1]): Workplace {
    const panes = new THREE.Mesh(windows, this.unlit);
    solid.add(panes);
    this.addOccluder(solid, place.x, place.z, place.w / 2, place.d / 2, height);
    const site = buildingSite(place, sign);
    site.position.set(place.x, 0, place.z);
    site.receiveShadow = true;
    this.group.add(site);
    return { solid, panes, site };
  }

  private addOccluder(mesh: THREE.Mesh, x: number, z: number, halfWidth: number, halfDepth: number, height: number): void {
    mesh.position.set(x, 0, z);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.occluders.push({ mesh, x, z, halfWidth, front: z + halfDepth, height });
  }

  update(world: World, time: number, lamps: boolean): void {
    this.wardrobe.wear(seasonOf(world));
    this.bulbs.material = lamps ? this.lit : this.bulbOff;
    this.glow.visible = lamps;
    this.shutter.visible = !storeOpen(world);
    this.bakery.solid.visible = bakeryOpen(world);
    this.bakery.site.visible = !bakeryOpen(world);
    this.bakery.warm.visible = somethingReady(world);
    this.museum.solid.visible = museumOpen(world);
    this.museum.site.visible = !museumOpen(world);
    this.museum.panes.material = lamps ? this.lit : this.unlit;
    for (const [{ solid, panes, site }, open] of [[this.flowerShop, flowerShopOpen(world)], [this.school, schoolOpen(world)], [this.workshop, workshopOpen(world)]] as const) {
      solid.visible = open;
      site.visible = !open;
      panes.material = lamps ? this.lit : this.unlit;
    }
    this.beach.gate.visible = beachOpen(world);
    this.beach.closed.visible = !beachOpen(world);
    this.forest.gate.visible = forestOpen(world);
    this.forest.closed.visible = !forestOpen(world);
    this.mountains.gate.visible = mountainOpen(world);
    this.mountains.closed.visible = !mountainOpen(world);
    this.bakery.panes.material = lamps ? this.lit : this.unlit;
    for (const [id, panes] of this.windows) panes.material = lamps && (id !== 'newcomer' || world.arrival === 'done') ? this.lit : this.unlit;
    const at = new THREE.Object3D();
    const color = new THREE.Color();
    IDEAS.forEach((idea, i) => {
      const status = ideaStatus(world, idea.id);
      const progress = Math.min(1, world.deeds[idea.deed] / idea.count);
      const size = { owned: 1.25, full: 1.05 + Math.sin(time * 5) * 0.16, filling: 0.4 + progress * 0.45, silhouette: 0.35, hidden: 0.0001 }[status];
      at.position.set(...BLOSSOMS[idea.id]);
      at.rotation.set(-0.35, 0, status === 'owned' ? Math.sin(time + i) * 0.15 : 0);
      at.scale.setScalar(size);
      at.updateMatrix();
      this.blossoms.setMatrixAt(i, at.matrix);
      if (status === 'owned') color.set(BLOSSOM_COLORS[idea.id]);
      else color.set({ full: '#ffe45e', filling: '#ffc4d6', silhouette: '#7f9a78', hidden: '#000000' }[status]);
      this.blossoms.setColorAt(i, color);
    });
    this.blossoms.instanceMatrix.needsUpdate = true;
    this.blossoms.instanceColor!.needsUpdate = true;
  }
}
