import * as THREE from 'three';
import { FISH, INSECTS } from '../data/finds';
import { BACK, CLASSROOM, DONATION_BOX, FRONT, GAP, INTERIORS, LESSON_SPOTS, MUSEUM_DESK, MUSEUM_ROOMS, PUPIL_DESKS, SCHOOL_DESK, type Stand, STANDS, STEP_Z, WALL, type Wing } from '../data/interiors';
import type { Point } from '../data/layout';
import { regionOf } from '../sim/regions';
import type { FindId, World } from '../sim/types';
import { icon, type IconName } from '../ui/icons';
import { ball, block, cone, dome, jewel, pill, ring, Shaper, star, type Triple, tube } from './shaper';

const HEIGHT = 2.7;
const DOOR_HEIGHT = 2;
const DEPTH = FRONT - BACK;
const WOOD = '#c98a4b';
const DARK_WOOD = '#a86f3f';
const TRIM = '#fff8ea';
/** Height of the stool a pupil sits on. */
export const STOOL = 0.42;

export type Add = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple, size?: Triple | number) => void;
export const adder = <K extends string>(s: Shaper<K>, key: K): Add => (shape, color, at, turn, size) => void s.add(key, shape, color, { at, turn, size });

/** Floor, back wall and the walls on both sides of a room, open at the front. */
export function shell(add: Add, x0: number, x1: number, wall: string, floor: string, doors: { left: boolean; right: boolean }): void {
  const [w, x] = [x1 - x0, (x0 + x1) / 2];
  const middle = (BACK + FRONT) / 2;
  add(block(w, 0.1, DEPTH), floor, [x, -0.05, middle]);
  add(block(w, 0.3, 0.12), DARK_WOOD, [x, -0.2, FRONT + 0.05]);
  add(block(w, HEIGHT, 0.1), wall, [x, HEIGHT / 2, BACK - 0.05]);
  add(block(w, 0.14, 0.05), TRIM, [x, 0.07, BACK + 0.02]);
  add(block(w + 0.1, 0.1, 0.16), TRIM, [x, HEIGHT + 0.05, BACK - 0.05]);
  for (const [edge, side, door] of [[x0, 1, doors.left], [x1, -1, doors.right]] as const) {
    const at = edge + (side * WALL) / 4;
    const parts = door ? [[BACK, GAP.z - GAP.half, 0], [GAP.z + GAP.half, FRONT, 0], [GAP.z - GAP.half, GAP.z + GAP.half, DOOR_HEIGHT]] : [[BACK, FRONT, 0]];
    for (const [from, to, low] of parts as [number, number, number][]) add(block(WALL / 2, HEIGHT - low, to - from), wall, [at, (HEIGHT + low) / 2, (from + to) / 2]);
    if (door) for (const z of [GAP.z - GAP.half, GAP.z + GAP.half]) add(block(WALL / 2 + 0.04, DOOR_HEIGHT, 0.1), TRIM, [at, DOOR_HEIGHT / 2, z]);
    add(block(WALL / 2, 0.1, DEPTH), TRIM, [at, HEIGHT + 0.05, middle]);
  }
}

export function doormat(add: Add, { x, z }: Point): void {
  add(block(1.3, 0.03, 0.7), '#5fb548', [x, 0.015, z]);
  add(block(1.1, 0.035, 0.52), '#8ed17a', [x, 0.018, z]);
  add(star(0.17), '#fff3dc', [x, 0.04, z], [-Math.PI / 2, 0, 0]);
}

/** An open book, leaning towards the reader. */
function openBook(add: Add, x: number, y: number, z: number): void {
  add(block(0.72, 0.04, 0.44), DARK_WOOD, [x, y, z], [0.5, 0, 0]);
  for (const side of [-1, 1]) add(block(0.33, 0.04, 0.4), '#ffffff', [x + side * 0.17, y + 0.03, z + 0.02], [0.5, 0, 0]);
  add(star(0.09), '#ffc93c', [x - 0.17, y + 0.06, z + 0.04], [-1.07, 0, 0]);
  add(star(0.09), '#ff8fab', [x + 0.17, y + 0.06, z + 0.04], [-1.07, 0, 0]);
}

// --- Pictures ----------------------------------------------------------------

const COLUMNS = 8;
const CELL = 128;
/** Pictures lean back a little, towards the viewer. */
const LEAN = 0.5;

/** All pictures of a building side by side, so that they are painted in one go. */
function sheet(names: IconName[], rows: number): THREE.Texture {
  const cells = names.map((id, i) => icon(id).replace('<svg ', `<svg x="${(i % COLUMNS) * CELL + 4}" y="${Math.floor(i / COLUMNS) * CELL + 4}" width="${CELL - 8}" height="${CELL - 8}" `));
  const [w, h] = [COLUMNS * CELL, rows * CELL];
  const map = new THREE.TextureLoader().load(`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${cells.join('')}</svg>`)}`);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Small pictures standing in the room; each can move, turn round and be dark. */
export class Pictures {
  readonly mesh: THREE.Mesh;
  private readonly at: THREE.BufferAttribute;
  private readonly shade: THREE.BufferAttribute;

  constructor(private readonly ids: IconName[]) {
    const names = [...new Set(ids)];
    const rows = Math.ceil(names.length / COLUMNS);
    const shape = new THREE.BufferGeometry();
    const n = ids.length * 4;
    this.at = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.shade = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const uv = new Float32Array(n * 2);
    const index: number[] = [];
    ids.forEach((id, i) => {
      const cell = names.indexOf(id);
      const [u, v] = [(cell % COLUMNS) / COLUMNS, 1 - Math.floor(cell / COLUMNS) / rows];
      uv.set([u, v, u + 1 / COLUMNS, v, u, v - 1 / rows, u + 1 / COLUMNS, v - 1 / rows], i * 8);
      index.push(...[0, 2, 1, 2, 3, 1].map((k) => i * 4 + k));
    });
    shape.setAttribute('position', this.at).setAttribute('color', this.shade).setAttribute('uv', new THREE.BufferAttribute(uv, 2)).setIndex(index);
    this.mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: sheet(names, rows), vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
  }

  /** `width` below zero shows the picture the other way round. */
  put(i: number, x: number, y: number, z: number, width: number, height: number, light: number): void {
    const [up, back] = [(Math.cos(LEAN) * height) / 2, (Math.sin(LEAN) * height) / 2];
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], corner) => {
      this.at.setXYZ(i * 4 + corner, x + (sx! * width) / 2, y + sy! * up, z - sy! * back);
      this.shade.setXYZ(i * 4 + corner, light, light, light);
    });
  }

  /** Nothing to see here now. */
  hide(i: number): void {
    this.put(i, 0, -9, 0, 0, 0, 0);
  }

  done(): void {
    this.at.needsUpdate = this.shade.needsUpdate = true;
  }

  get length(): number {
    return this.ids.length;
  }
}

// --- The museum ----------------------------------------------------------------

const STAND_COLORS: Record<Wing, [string, string]> = {
  rocks: ['#574c70', '#c9b6ea'], insects: ['#b5793f', '#6cab4d'], hall: [WOOD, WOOD], water: ['#e8f3f7', '#2f86b0'], snow: ['#ffffff', '#8fb7dc'], island: ['#e2a35f', '#2a9d8f'],
};
/** Above every wing hangs one of its finds. */
const SIGNS: Partial<Record<Wing, FindId>> = { rocks: 'amethyst', insects: 'monarch', water: 'clownfish', snow: 'starFlake', island: 'pearl' };
const SIGN_LIST = MUSEUM_ROOMS.filter((r) => SIGNS[r.wing]);
const STEP = 0.12;
const topOf = (stand: Stand) => (stand.front ? STEP + 0.24 : 0.56);
const FLIES = new Set<FindId>(['monarch', 'peacock', 'rainbowButterfly', 'moth', 'bumblebee', 'dragonfly', 'firefly', 'ladybird']);

/** Something on the walls of every wing, so that each feels like another place. */
function dress(add: Add, wing: Wing, x0: number, x1: number): void {
  const w = x1 - x0;
  const along = (n: number, each: (x: number, i: number) => void) => {
    for (let i = 0; i < n; i++) each(x0 + ((i + 0.5) * w) / n, i);
  };
  const wall = BACK + 0.06;
  if (wing === 'rocks') along(9, (x, i) => add(jewel(0.1 + (i % 3) * 0.04), ['#ff6b8b', '#4cc9f0', '#ffd93d', '#8ee07a'][i % 4]!, [x, 2.35 - (i % 2) * 0.2, wall]));
  if (wing === 'insects') along(16, (x, i) => add(ball(0.2 + (i % 3) * 0.05, 8), i % 2 ? '#5fae4b' : '#7cc464', [x, 2.6 - (i % 3) * 0.08, wall + 0.05]));
  if (wing === 'water') along(20, (x, i) => add(ring(0.06 + (i % 4) * 0.03, 0.014), '#ffffff', [x, 1.75 + ((i * 7) % 5) * 0.17, wall]));
  if (wing === 'snow') along(12, (x, i) => (i % 2 ? add(star(0.12), '#ffffff', [x, 2 + (i % 3) * 0.15, wall]) : add(cone(0.07, 0.4 + (i % 3) * 0.12, 6), '#c9e8fb', [x, 2.45, wall + 0.05], [Math.PI, 0, 0])));
  if (wing === 'island') {
    for (const x of [x0 + 0.45, x1 - 0.45]) {
      add(tube(0.05, 0.08, 1.5, 8), '#a8743f', [x, 1.35, wall + 0.12]);
      for (let i = 0; i < 6; i++) add(pill(0.07, 0.42), i % 2 ? '#4fa84a' : '#6cc05c', [x + Math.sin(i * 1.05) * 0.26, 2.12, wall + 0.2 + Math.cos(i * 1.05) * 0.14], [0, 0, -Math.sin(i * 1.05) * 1.2], [1, 1, 0.4]);
    }
  }
}

function standShape(add: Add, glass: Add, stand: Stand, [base, trim]: [string, string]): void {
  const { x, z, id } = stand;
  const top = topOf(stand);
  const from = stand.front ? STEP : 0;
  add(block(0.76, top - from, 0.62), base, [x, (top + from) / 2, z]);
  add(block(0.84, 0.06, 0.7), trim, [x, top, z]);
  if (id in FISH) {
    const h = stand.front ? 0.52 : 0.66;
    add(block(0.7, 0.05, 0.54), '#ead9a4', [x, top + 0.05, z]);
    for (const [dx, tall] of [[-0.26, 0.24], [0.27, 0.17]] as const) add(pill(0.025, tall), '#4fae6a', [x + dx, top + 0.08 + tall / 2, z - 0.14]);
    glass(block(0.74, h, 0.58), '#8fdcf5', [x, top + 0.03 + h / 2, z]);
    add(block(0.78, 0.04, 0.04), trim, [x, top + h + 0.04, z - 0.29]);
  } else if (id in INSECTS) {
    add(tube(0.2, 0.15, 0.14, 12), '#c96f4a', [x, top + 0.09, z]);
    for (let i = 0; i < 5; i++) add(pill(0.03, 0.12), '#5fae4b', [x + Math.sin(i * 1.26) * 0.1, top + 0.2, z + Math.cos(i * 1.26) * 0.08], [0.4 * Math.cos(i * 1.26), 0, -0.6 * Math.sin(i * 1.26)]);
  } else add(ball(0.27, 12), trim === '#c9b6ea' ? '#7b2d52' : '#fff3dc', [x, top + 0.05, z], undefined, [1, 0.3, 0.85]);
}

/** Six rooms in a row. What the children gave is alive; the rest is a dark shape. */
export class MuseumView {
  readonly group = new THREE.Group();
  private readonly pictures = new Pictures([...STANDS.map((s) => s.id), ...SIGN_LIST.map((r) => SIGNS[r.wing]!)]);
  private readonly coins: THREE.Mesh;

  constructor() {
    const glassShapes = new Shaper<'glass'>();
    const glass = adder(glassShapes, 'glass');
    MUSEUM_ROOMS.forEach(({ wing, x0, x1, ids, wall, floor }, i) => {
      // A room each, so that rooms out of view are not drawn.
      const s = new Shaper<'room'>();
      const add = adder(s, 'room');
      shell(add, x0, x1, wall, floor, { left: i > 0, right: i < MUSEUM_ROOMS.length - 1 });
      dress(add, wing, x0, x1);
      if (ids.length > 0) {
        const [w, x] = [x1 - x0, (x0 + x1) / 2];
        add(block(w, STEP, FRONT - STEP_Z), STAND_COLORS[wing][0], [x, STEP / 2, (STEP_Z + FRONT) / 2]);
        add(block(w, 0.03, 0.08), STAND_COLORS[wing][1], [x, STEP + 0.015, STEP_Z + 0.04]);
        add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 26), '#fffdf5', [x, 2.12, BACK + 0.05], [Math.PI / 2, 0, 0]);
        add(ring(0.42, 0.035), '#ffc93c', [x, 2.12, BACK + 0.08]);
      } else this.hall(add);
      for (const stand of STANDS) if (ids.includes(stand.id)) standShape(add, glass, stand, STAND_COLORS[wing]);
      this.group.add(s.mesh('room'));
    });
    const inBox = new Shaper<'coins'>();
    for (let i = 0; i < 9; i++) inBox.add('coins', new THREE.CylinderGeometry(0.09, 0.09, 0.03, 14), '#ffc93c', { at: [DONATION_BOX.x + Math.sin(i * 2.4) * 0.12, 0.72 + i * 0.022, DONATION_BOX.z + Math.cos(i * 2.4) * 0.1], turn: [0.3 * Math.sin(i), 0, 0.3 * Math.cos(i)] });
    this.coins = inBox.mesh('coins');
    glass(block(0.5, 0.5, 0.42), '#bfeaff', [DONATION_BOX.x, 0.92, DONATION_BOX.z]);
    const panes = new THREE.Mesh(glassShapes.geometry('glass'), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false }));
    this.group.add(this.coins, this.pictures.mesh, panes);
  }

  private hall(add: Add): void {
    const { x, z } = MUSEUM_DESK;
    add(block(1.5, 0.02, 4), '#c8413b', [x, 0.01, 0.75]);
    for (const side of [-1, 1]) add(block(0.07, 0.025, 4), '#ffc93c', [x + side * 0.68, 0.012, 0.75]);
    add(block(2.2, 0.8, 0.7), WOOD, [x, 0.4, z]);
    add(block(2.36, 0.08, 0.84), DARK_WOOD, [x, 0.84, z]);
    for (const side of [-0.7, 0, 0.7]) add(block(0.56, 0.55, 0.03), '#dba768', [x + side, 0.4, z + 0.36]);
    openBook(add, x, 1, z);
    add(block(0.62, 0.66, 0.52), '#3a6ea5', [DONATION_BOX.x, 0.33, DONATION_BOX.z]);
    add(block(0.6, 0.05, 0.5), '#3a6ea5', [DONATION_BOX.x, 1.19, DONATION_BOX.z]);
    add(block(0.24, 0.02, 0.05), '#22304a', [DONATION_BOX.x, 1.22, DONATION_BOX.z]);
    // A scallop as large as the one on the roof.
    for (let i = -3; i <= 3; i++) add(pill(0.09, 0.5), i % 2 ? '#ffc2b3' : '#ff9f8a', [x + Math.sin(i * 0.32) * 0.36, 1.86 + Math.cos(i * 0.32) * 0.36, BACK + 0.1], [0, 0, -i * 0.32]);
    add(block(0.44, 0.16, 0.14), '#e0745f', [x, 1.8, BACK + 0.12]);
    for (const at of [166.1, 172.9]) {
      add(tube(0.16, 0.19, 2.4, 14), '#ffffff', [at, 1.2, BACK + 0.35]);
      for (const y of [0.08, 2.45]) add(block(0.5, 0.16, 0.5), '#e8dcc4', [at, y, BACK + 0.35]);
      add(tube(0.24, 0.17, 0.4, 12), '#2a9d8f', [at, 0.2, 2.9]);
      for (let i = 0; i < 7; i++) add(pill(0.07, 0.36), i % 2 ? '#4fa84a' : '#6cc05c', [at + Math.sin(i * 0.9) * 0.17, 0.66, 2.9 + Math.cos(i * 0.9) * 0.17], [Math.cos(i * 0.9) * 0.5, 0, -Math.sin(i * 0.9) * 0.5]);
    }
    doormat(add, INTERIORS.museum.mat);
  }

  update(world: World, time: number): void {
    if (!world.players.some((p) => regionOf(p.x) === 'museum')) return;
    this.coins.visible = world.donations > 0;
    STANDS.forEach((stand, i) => {
      const { id, x, z } = stand;
      const top = topOf(stand);
      const own = time + i * 1.7;
      if (!world.given.includes(id)) {
        // What can be given glows softly; what is missing stays in the dark.
        const light = world.found.includes(id) ? 0.35 + Math.sin(time * 3) * 0.15 : 0.07;
        this.pictures.put(i, x, top + 0.38, z, 0.46, 0.46, light);
      } else if (id in FISH) {
        const swim = Math.sin(own * 0.8);
        this.pictures.put(i, x + swim * 0.13, top + 0.34 + Math.sin(own * 1.3) * 0.04, z, Math.cos(own * 0.8) > 0 ? -0.42 : 0.42, 0.42, 1);
      } else if (FLIES.has(id)) {
        const flap = 0.62 + Math.abs(Math.sin(own * 6)) * 0.38;
        this.pictures.put(i, x + Math.sin(own * 0.9) * 0.16, top + 0.56 + Math.sin(own * 1.7) * 0.1, z, 0.48 * flap, 0.48, 1);
      } else this.pictures.put(i, x, top + 0.4 + Math.sin(own * 1.4) * 0.02, z, 0.5, 0.5, 1);
    });
    SIGN_LIST.forEach(({ x0, x1 }, i) => this.pictures.put(STANDS.length + i, (x0 + x1) / 2, 2.12, BACK + 0.26, 0.6, 0.6, 1));
    this.pictures.done();
  }
}

// --- The school ----------------------------------------------------------------

const BELLS = ['#e63946', '#ffd02e', '#38b36b', '#3f8efc'];
const WALL_STARS = 50;

/** One classroom, with a corner for every game and a star on the wall for every game that was finished. */
export class SchoolView {
  readonly group = new THREE.Group();
  private readonly stars: THREE.InstancedMesh;

  constructor() {
    const s = new Shaper<'room'>();
    const add = adder(s, 'room');
    const { x0, x1 } = CLASSROOM;
    shell(add, x0, x1, '#ffe9c2', '#c99a62', { left: false, right: false });
    for (let i = 1; i < 8; i++) add(block(x1 - x0, 0.004, 0.03), '#b08250', [(x0 + x1) / 2, 0.003, BACK + (i * DEPTH) / 8]);
    add(block(x1 - x0, 0.9, 0.03), '#9ed0c4', [(x0 + x1) / 2, 0.55, BACK + 0.015]);
    add(block(x1 - x0, 0.06, 0.06), TRIM, [(x0 + x1) / 2, 1.02, BACK + 0.03]);
    this.counting(add, LESSON_SPOTS.counting);
    this.pairs(add, LESSON_SPOTS.pairs);
    this.next(add, LESSON_SPOTS.next);
    this.tune(add, LESSON_SPOTS.tune);
    const desk = SCHOOL_DESK;
    add(block(1.2, 0.72, 0.65), WOOD, [desk.x, 0.36, desk.z]);
    add(block(1.32, 0.07, 0.76), DARK_WOOD, [desk.x, 0.75, desk.z]);
    openBook(add, desk.x - 0.12, 0.9, desk.z);
    add(ball(0.09, 10), '#e63946', [desk.x + 0.46, 0.87, desk.z + 0.1]);
    add(pill(0.012, 0.06), '#5b4636', [desk.x + 0.46, 0.98, desk.z + 0.1]);
    PUPIL_DESKS.forEach(({ x, z }, i) => {
      add(block(0.9, 0.06, 0.55), '#dba768', [x, 0.6, z]);
      for (const [dx, dz] of [[-0.38, -0.2], [0.38, -0.2], [-0.38, 0.2], [0.38, 0.2]] as const) add(block(0.06, 0.58, 0.06), '#5c8fbf', [x + dx, 0.29, z + dz]);
      add(block(0.3, 0.02, 0.22), '#ffffff', [x - 0.12, 0.64, z], [0, 0.15, 0]);
      add(pill(0.015, 0.16), BELLS[i]!, [x + 0.2, 0.65, z], [Math.PI / 2, 0, 0.4]);
      add(tube(0.2, 0.2, 0.05, 14), BELLS[i]!, [x, STOOL, z + 0.8]);
      add(tube(0.05, 0.12, STOOL, 10), '#8d99ae', [x, STOOL / 2, z + 0.8]);
    });
    doormat(add, INTERIORS.school.mat);
    this.group.add(s.mesh('room'));
    this.stars = new THREE.InstancedMesh(star(0.1), new THREE.MeshStandardMaterial({ color: '#ffc93c', roughness: 0.5 }), WALL_STARS);
    const at = new THREE.Matrix4();
    for (let i = 0; i < WALL_STARS; i++) this.stars.setMatrixAt(i, at.makeTranslation(x0 + 0.5 + (i % 25) * 0.4585, 2.55 - Math.floor(i / 25) * 0.24, BACK + 0.02));
    this.stars.count = 0;
    this.stars.frustumCulled = false;
    this.group.add(this.stars);
  }

  /** The board, with something to count. */
  private counting(add: Add, { x }: Point): void {
    add(block(2.5, 1.15, 0.06), WOOD, [x, 1.58, BACK + 0.05]);
    add(block(2.34, 1, 0.04), '#2f6b57', [x, 1.58, BACK + 0.08]);
    for (let i = 0; i < 5; i++) add(ball(0.11, 10), i < 3 ? '#ffffff' : '#ffd93d', [x - 0.8 + i * 0.4, 1.68 + (i % 2) * 0.12, BACK + 0.11], undefined, [1, 1, 0.15]);
    add(block(1.6, 0.03, 0.02), '#cfe8dd', [x, 1.28, BACK + 0.11]);
    add(block(2.3, 0.06, 0.2), DARK_WOOD, [x, 0.98, BACK + 0.14]);
    for (const [i, color] of ['#ffffff', '#ff8fab', '#ffd93d'].entries()) add(pill(0.02, 0.1), color, [x - 0.5 + i * 0.25, 1.03, BACK + 0.17], [0, 0, Math.PI / 2]);
  }

  /** A table with cards, two of them turned over. */
  private pairs(add: Add, { x, z }: Point): void {
    add(block(1.5, 0.08, 0.9), '#dba768', [x, 0.66, z]);
    for (const [dx, dz] of [[-0.65, -0.35], [0.65, -0.35], [-0.65, 0.35], [0.65, 0.35]] as const) add(block(0.09, 0.64, 0.09), WOOD, [x + dx, 0.32, z + dz]);
    for (let i = 0; i < 8; i++) {
      const [cx, cz, open] = [x - 0.51 + (i % 4) * 0.34, z - 0.19 + Math.floor(i / 4) * 0.4, i === 1 || i === 6];
      add(block(0.27, 0.025, 0.34), open ? '#ffffff' : '#4cc9f0', [cx, 0.715, cz]);
      if (open) add(star(0.1), '#e63946', [cx, 0.74, cz], [-Math.PI / 2, 0, 0]);
      else add(ball(0.05, 8), '#ffffff', [cx, 0.728, cz], undefined, [1, 0.2, 1]);
    }
  }

  /** Blocks in a row that asks for one more. */
  private next(add: Add, { x, z }: Point): void {
    add(block(1.6, 0.7, 0.6), '#ff9f6b', [x, 0.35, z]);
    add(block(1.7, 0.06, 0.7), TRIM, [x, 0.72, z]);
    ['#e4572e', '#38a8e0', '#e4572e', '#38a8e0'].forEach((color, i) => add(i % 2 ? ball(0.15, 14) : block(0.26, 0.26, 0.26), color, [x - 0.6 + i * 0.34, 0.89, z]));
    for (const [dx, dy, w, h] of [[0, 0.14, 0.28, 0.03], [0, -0.13, 0.28, 0.03], [-0.13, 0, 0.03, 0.28], [0.13, 0, 0.03, 0.28]] as const) add(block(w, h, 0.03), '#5b4636', [x + 0.62 + dx, 0.89 + dy, z]);
  }

  private tune(add: Add, { x, z }: Point): void {
    for (const side of [-0.7, 0.7]) add(block(0.09, 1.35, 0.09), WOOD, [x + side, 0.68, z]);
    for (const side of [-0.7, 0.7]) add(block(0.12, 0.08, 0.6), DARK_WOOD, [x + side, 0.04, z]);
    add(block(1.55, 0.1, 0.12), DARK_WOOD, [x, 1.36, z]);
    BELLS.forEach((color, i) => {
      const bx = x - 0.48 + i * 0.32;
      const r = 0.15 - i * 0.012;
      add(tube(0.012, 0.012, 0.14, 6), '#8d99ae', [bx, 1.26, z]);
      add(dome(r), color, [bx, 1.05, z], undefined, [1, 1.25, 1]);
      add(tube(r, r * 1.3, 0.12, 14), color, [bx, 1, z]);
      add(ball(0.04, 8), '#ffc93c', [bx, 0.92, z]);
    });
  }

  update(world: World): void {
    this.stars.count = Math.min(WALL_STARS, world.school.stars);
  }
}
