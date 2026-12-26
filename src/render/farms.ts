import * as THREE from 'three';
import { FARM_BOARD, FARM_DOOR, FARM_ENTRANCE, FARM_EXIT, FARM_PATH, FARMHOUSE, FARMS, FRONT_HEDGE, LANE, PAINTS, type PaintPart, PLOT_WIDTH, PLOTS, plotX, SIDE_GATE } from '../data/farms';
import { TILE, tileCenter } from '../data/layout';
import { ownColor } from '../sim/packs';
import { seasonOf } from '../sim/seasons';
import type { World } from '../sim/types';
import { farmTiles } from '../sim/world';
import { emblemShape } from './emblems';
import { glowPools, type Occluder, roof, treeShape } from './props';
import { Wardrobe } from './seasons';
import { ball, block, cone, paint, Shaper, type Triple, tube } from './shaper';

const WOOD = '#c98a4b';
const DARK_WOOD = '#8a5a35';
const CREAM = '#fff8ea';
const GLASS = '#bfe9f5';
const PATH = '#ecd3a0';
const HEDGE = ['#4f9a40', '#5aa84a', '#478f3b'];

type Add = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple, size?: Triple | number) => void;

/** A farm gate with a sprout as its sign, standing across the x or the z axis. */
export function farmArch(add: Add, across: 'x' | 'z'): void {
  const at = (along: number, y: number, out = 0): Triple => (across === 'x' ? [along, y, out] : [out, y, along]);
  const beam = (length: number, h: number, d: number) => (across === 'x' ? block(length, h, d) : block(d, h, length));
  for (const side of [-1.25, 1.25]) {
    add(block(0.24, 2.3, 0.24), DARK_WOOD, at(side, 1.15));
    add(cone(0.22, 0.22, 4), WOOD, at(side, 2.75));
  }
  add(beam(3.1, 0.2, 0.2), WOOD, at(0, 2.3));
  add(beam(2.6, 0.12, 0.12), WOOD, at(0, 1.98));
  add(ball(0.34, 12), '#8a5a35', at(0, 2.45), [0, 0, 0], [1, 0.5, 1]);
  add(tube(0.04, 0.05, 0.4, 6), '#5fb548', at(0, 2.75));
  for (const side of [-1, 1]) add(ball(0.2, 9), '#5fb548', at(side * 0.19, 2.95), [0, 0, 0], across === 'x' ? [1, 0.55, 0.4] : [0.4, 0.55, 1]);
}

/** The colour of a part: chosen, or the owner's own. */
export const partColor = (world: World, plot: number, part: PaintPart): string => {
  const farm = world.farms[plot]!;
  return PAINTS[farm.paint[part] ?? -1] ?? (part === 'walls' ? CREAM : (ownColor(world, farm.owner) ?? CREAM));
};

/** Grass, hedges, paths and gates, the same for every farm. */
function land(): THREE.Mesh {
  const s = new Shaper<'l'>();
  const add: Add = (shape, color, at, turn, size) => void s.add('l', shape, color, { at, turn, size });
  const flat = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  const middle = (FARMS.x0 + FARMS.x1) / 2;
  add(flat(FARMS.x1 - FARMS.x0 + 90, 100), '#93cf6c', [middle, 0, 0]);
  for (let i = 0; i < 260; i++) add(new THREE.CircleGeometry(0.4 + (i % 5) * 0.16, 9), i % 3 ? '#8ac764' : '#9ed97a', [FARMS.x0 - 8 + ((i * 7.31) % (FARMS.x1 - FARMS.x0 + 16)), 0.006, FARMS.z0 - 3 + ((i * 3.77) % 29)], [-Math.PI / 2, 0, 0]);
  add(flat(FARMS.x1 - FARMS.x0, LANE.z1 - LANE.z0 - 1), PATH, [middle, 0.012, (LANE.z0 + LANE.z1) / 2]);
  const hedge = (x: number, z: number, i: number, size: number) => add(ball(size + (i % 3) * 0.05, 8), HEDGE[i % 3]!, [x, size * 0.45, z], [0, 0, 0], [1, 0.95, 1]);
  const row = (from: Triple, to: Triple, size: number) => {
    const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const count = Math.ceil(length / (size * 1.35));
    for (let i = 0; i <= count; i++) hedge(from[0] + ((to[0] - from[0]) * i) / count, from[2] + ((to[2] - from[2]) * i) / count, i, size);
  };
  row([FARMS.x0, 0, FARMS.z0 - 0.7], [FARMS.x1, 0, FARMS.z0 - 0.7], 0.95);
  for (const x of [FARMS.x0 - 0.7, FARMS.x1 + 0.7]) row([x, 0, FARMS.z0], [x, 0, FARMS.z1], 0.95);
  for (let plot = 0; plot < PLOTS; plot++) {
    const x = plotX(plot);
    const door = x + FARM_DOOR.x;
    add(flat(FARM_PATH * 2, LANE.z0 + 0.8 - FARM_DOOR.z), PATH, [door, 0.013, (FARM_DOOR.z + LANE.z0 + 0.8) / 2]);
    row([x + 0.3, 0, FRONT_HEDGE.z], [door - FRONT_HEDGE.gap - 0.2, 0, FRONT_HEDGE.z], 0.42);
    row([door + FRONT_HEDGE.gap + 0.2, 0, FRONT_HEDGE.z], [x + PLOT_WIDTH - 0.3, 0, FRONT_HEDGE.z], 0.42);
    for (const side of [-1, 1]) {
      add(block(0.2, 1, 0.2), WOOD, [door + side * FRONT_HEDGE.gap, 0.5, FRONT_HEDGE.z]);
      add(ball(0.15, 9), CREAM, [door + side * FRONT_HEDGE.gap, 1.08, FRONT_HEDGE.z]);
    }
    farmArch((shape, color, [ax, y, z], turn, size) => add(shape, color, [door + ax, y, FARM_EXIT.z + 0.8 + z], turn, size), 'x');
    if (plot === 0) continue;
    row([x, 0, FARMS.z0], [x, 0, SIDE_GATE.z - SIDE_GATE.half - 0.2], 0.42);
    row([x, 0, SIDE_GATE.z + SIDE_GATE.half + 0.2], [x, 0, FRONT_HEDGE.z], 0.42);
    // A little gate that always stands open.
    for (const side of [-1, 1]) {
      const z = SIDE_GATE.z + side * SIDE_GATE.half;
      add(block(0.18, 0.95, 0.18), WOOD, [x, 0.48, z]);
      for (const y of [0.3, 0.6]) add(block(0.95, 0.1, 0.07), '#dba768', [x + 0.5, y, z]);
      add(block(0.09, 0.62, 0.09), '#dba768', [x + 0.92, 0.42, z]);
    }
    add(new THREE.CircleGeometry(0.95, 16), PATH, [x, 0.011, SIDE_GATE.z], [-Math.PI / 2, 0, 0]);
  }
  const mesh = s.mesh('l');
  mesh.receiveShadow = true;
  return mesh;
}

type HousePart = 'solid' | 'glass';

/** A farmhouse grows with its owner: first a dormer, then a room under a second roof. */
function farmhouse(world: World, plot: number): { solid: THREE.Mesh; glass: THREE.BufferGeometry; height: number } {
  const farm = world.farms[plot]!;
  const owner = world.avatars.find((a) => a.id === farm.owner);
  const color = (part: PaintPart) => partColor(world, plot, part);
  const s = new Shaper<HousePart>();
  const add: Add = (shape, c, at, turn, size) => void s.add('solid', shape, c, { at, turn, size });
  const { w, d } = FARMHOUSE;
  const front = d / 2;
  const base = farm.house === 2 ? 3.7 : 2.1;
  const pane = (x: number, y: number, z: number) => {
    add(block(0.95, 0.95, 0.08), CREAM, [x, y, z]);
    s.add('glass', block(0.75, 0.75, 0.06), GLASS, { at: [x, y, z + 0.03] });
    add(block(0.06, 0.75, 0.04), CREAM, [x, y, z + 0.08]);
    add(block(0.75, 0.06, 0.04), CREAM, [x, y, z + 0.08]);
  };
  add(block(w, base, d), color('walls'), [0, base / 2, 0]);
  add(block(w + 0.1, 0.25, d + 0.1), '#c9b79c', [0, 0.12, 0]);
  add(roof(w + 0.8, 1.6, d + 0.7), color('roof'), [0, base - 0.05, 0]);
  add(block(0.45, 0.9, 0.45), '#c96f4a', [w * 0.28, base + 0.9, -0.6]);
  add(block(1.12, 1.72, 0.06), CREAM, [0, 0.86, front + 0.01]);
  add(block(0.92, 1.6, 0.08), color('door'), [0, 0.82, front + 0.04]);
  add(ball(0.055, 8), '#ffc93c', [0.3, 0.82, front + 0.11]);
  add(block(1.2, 0.05, 0.6), color('mat'), [0, 0.03, front + 0.42]);
  add(block(1, 0.055, 0.42), CREAM, [0, 0.03, front + 0.42]);
  if (owner) {
    // Their own mark, whatever the colours are.
    add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), ownColor(world, owner.id)!, [0, base + 0.55, front + 0.38], [Math.PI / 2, 0, 0]);
    add(emblemShape(owner.emblem, 0.62), '#ffffff', [0, base + 0.55, front + 0.4]);
  }
  for (const x of [-w * 0.33, w * 0.33]) {
    pane(x, 1.2, front + 0.01);
    add(block(1, 0.2, 0.24), DARK_WOOD, [x, 0.62, front + 0.12]);
    for (let i = -1; i <= 1; i++) add(ball(0.11, 8), ['#ff8fab', '#ffd93d', '#ffffff'][i + 1]!, [x + i * 0.28, 0.79, front + 0.14]);
    if (farm.house === 2) pane(x, 2.85, front + 0.01);
  }
  if (farm.house === 2) add(block(w + 0.08, 0.14, d + 0.08), CREAM, [0, 2.05, 0]);
  if (farm.house === 1) {
    // Two dormers on the roof.
    for (const side of [-1, 1]) {
      add(block(0.9, 0.8, 1.2), color('walls'), [side * 1.7, 2.55, front - 0.3]);
      add(roof(1.2, 0.5, 1.4), color('roof'), [side * 1.7, 2.92, front - 0.3]);
      s.add('glass', block(0.5, 0.45, 0.06), GLASS, { at: [side * 1.7, 2.58, front + 0.32] });
    }
  }
  return { solid: s.mesh('solid'), glass: s.geometry('glass'), height: base + 1.5 };
}

/** The board beside the house, and boards around the field, both in the owner's colours. */
function yard(world: World, plot: number): THREE.Mesh {
  const farm = world.farms[plot]!;
  const owner = world.avatars.find((a) => a.id === farm.owner);
  const s = new Shaper<'y'>();
  const [x, z] = [plotX(plot) + FARM_BOARD.x, FARM_BOARD.z];
  for (const side of [-0.42, 0.42]) s.add('y', block(0.1, 1.5, 0.1), DARK_WOOD, { at: [x + side, 0.75, z] });
  s.add('y', block(1.15, 0.85, 0.1), WOOD, { at: [x, 1.2, z + 0.06] });
  s.add('y', block(1, 0.7, 0.03), ownColor(world, farm.owner) ?? CREAM, { at: [x, 1.2, z + 0.12] });
  if (owner) s.add('y', emblemShape(owner.emblem, 0.6), '#ffffff', { at: [x, 1.2, z + 0.13] });
  const edge = partColor(world, plot, 'edge');
  const tiles = farmTiles(plot, farm.field);
  const has = new Set(tiles.map((t) => `${t.gx},${t.gz}`));
  for (const { gx, gz } of tiles) {
    const c = tileCenter({ gx, gz });
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      if (!has.has(`${gx + dx},${gz + dz}`)) s.add('y', dx ? block(0.1, 0.16, TILE + 0.1) : block(TILE + 0.1, 0.16, 0.1), edge, { at: [c.x + (dx * TILE) / 2, 0.08, c.z + (dz * TILE) / 2] });
  }
  const mesh = s.mesh('y');
  mesh.receiveShadow = true;
  return mesh;
}

interface Built {
  key: string;
  solid: THREE.Mesh;
  panes: THREE.Mesh;
  yard: THREE.Mesh;
  roofs: Wardrobe;
  occluder: Occluder;
}

/** The farm lane. Only drawn for the half that is there. */
export class FarmView {
  readonly group = new THREE.Group();
  private readonly built: Built[] = [];
  private readonly wardrobe = new Wardrobe();
  private readonly lit = new THREE.MeshBasicMaterial({ color: '#ffe08a' });
  private readonly unlit = new THREE.MeshStandardMaterial({ color: GLASS, roughness: 0.3 });
  private readonly glow: THREE.Mesh;

  constructor() {
    this.group.add(land());
    const at = new THREE.Object3D();
    for (const kind of [0, 1]) {
      const trees = new THREE.InstancedMesh(treeShape(kind), paint, 60);
      for (let i = 0; i < 60; i++) {
        at.position.set(FARMS.x0 - 14 + (((i * 2 + kind) * 1.07) % 1 + i) * ((FARMS.x1 - FARMS.x0 + 28) / 60), 0, FARMS.z0 - 3.2 - ((i * 3.7 + kind * 2) % 9));
        at.scale.setScalar(1.1 + ((i * 1.3) % 0.7));
        at.updateMatrix();
        trees.setMatrixAt(i, at.matrix);
      }
      trees.computeBoundingSphere();
      this.group.add(trees);
    }
    this.wardrobe.add('plants', this.group);
    this.glow = new THREE.Mesh(
      glowPools(Array.from({ length: PLOTS }, (_, plot): [number, number, number][] => [[plotX(plot) + FARM_DOOR.x, FARM_DOOR.z + 0.6, 2.8], [plotX(plot) + FARM_ENTRANCE.x, FARM_ENTRANCE.z, 3.2]]).flat()),
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.group.add(this.glow);
  }

  get occluders(): Occluder[] {
    return this.built.map((farm) => farm.occluder);
  }

  private build(world: World, plot: number, key: string): Built {
    const old = this.built[plot];
    if (old) {
      for (const mesh of [old.solid, old.panes, old.yard]) mesh.geometry.dispose();
      this.group.remove(old.solid, old.yard);
    }
    const { solid, glass, height } = farmhouse(world, plot);
    const panes = new THREE.Mesh(glass, this.unlit);
    const [x, z] = [plotX(plot) + FARMHOUSE.x, FARMHOUSE.z];
    solid.position.set(x, 0, z);
    solid.receiveShadow = true;
    solid.add(panes);
    const roofs = new Wardrobe();
    roofs.add('building', solid);
    const around = yard(world, plot);
    this.group.add(solid, around);
    return { key, solid, panes, yard: around, roofs, occluder: { mesh: solid, x, z, halfWidth: FARMHOUSE.w / 2 + 0.4, front: z + FARMHOUSE.d / 2, height } };
  }

  update(world: World, lamps: boolean): void {
    // Another village may have fewer farms.
    for (const gone of this.built.splice(world.farms.length)) this.group.remove(gone.solid, gone.yard);
    const season = seasonOf(world);
    this.wardrobe.wear(season);
    world.farms.forEach((farm, plot) => {
      const owner = world.avatars.find((a) => a.id === farm.owner);
      const key = JSON.stringify([farm.field, farm.house, farm.paint, owner?.color, owner?.emblem]);
      if (this.built[plot]?.key !== key) this.built[plot] = this.build(world, plot, key);
      const built = this.built[plot]!;
      built.roofs.wear(season);
      built.panes.material = lamps ? this.lit : this.unlit;
    });
    this.glow.visible = lamps;
  }
}
