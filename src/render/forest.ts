import * as THREE from 'three';
import { BRIDGE, BROOK, FORAGE_IDS, FOREST_GATE, HOLLOW_LOG, LOG_TREES, MAX_FORAGE, WOODS } from '../data/forest';
import type { ForageId, World } from '../sim/types';
import { instanced } from './crops';
import { type Occluder, treeShape } from './props';
import { Wardrobe } from './seasons';
import { seasonOf } from '../sim/seasons';
import { ball, block, cone, dome, paint, pill, ring, Shaper, type Triple, tube } from './shaper';

export const BROOK_LEVEL = 0.03;
const MIDDLE = { x: (WOODS.x0 + WOODS.x1) / 2, z: (WOODS.z0 + WOODS.z1) / 2 };
const BARK = '#8a5a35';
const DARK_BARK = '#6b4226';
const SPLIT = '#e5bd86';

type Add = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple, size?: Triple | number) => void;

/** The arch both gates share: rough logs with leaves and two mushrooms. It stands across the x axis. */
export function forestArch(add: Add): void {
  for (const z of [-1.25, 1.25]) {
    add(tube(0.13, 0.18, 2.3, 9), BARK, [0, 1.15, z]);
    add(cone(0.17, 0.2, 9), '#e4572e', [0.08, 0.36, z + (z > 0 ? 0.24 : -0.24)]);
    add(tube(0.05, 0.06, 0.28, 8), '#fff3dc', [0.08, 0.14, z + (z > 0 ? 0.24 : -0.24)]);
  }
  add(tube(0.14, 0.14, 3, 9), DARK_BARK, [0, 2.3, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 9; i++) add(ball(0.26 + (i % 3) * 0.05, 8), ['#4f9a40', '#66b552', '#3f8f4a'][i % 3]!, [(i % 2) * 0.12 - 0.06, 2.42 + (i % 2) * 0.12, -1.4 + i * 0.35], [0, 0, 0], [0.8, 0.75, 1]);
  // A small fir as a sign, seen from both sides.
  for (let i = 0; i < 3; i++) add(cone(0.36 - i * 0.09, 0.36, 10), '#59b062', [0, 2.85 + i * 0.22, 0]);
}

const FORAGE_MODELS: Record<ForageId, (add: Add) => void> = {
  mushroom(add) {
    for (const [x, z, r] of [[0, 0, 0.2], [0.2, 0.1, 0.13], [-0.16, 0.13, 0.11]] as const) {
      add(tube(r * 0.35, r * 0.45, r * 1.5, 9), '#fff3dc', [x, r * 0.75, z]);
      add(dome(r), '#e4572e', [x, r * 1.3, z], [0, 0, 0], [1, 0.85, 1]);
      for (let i = 0; i < 4; i++) add(ball(r * 0.17, 6), '#ffffff', [x + Math.sin(i * 1.6 + 0.4) * r * 0.62, r * 1.88, z + Math.cos(i * 1.6 + 0.4) * r * 0.62], [0, 0, 0], [1, 0.6, 1]);
    }
  },
  berries(add) {
    for (const [x, y, z, r] of [[0, 0.17, 0, 0.24], [0.19, 0.13, 0.06, 0.17], [-0.18, 0.13, 0.05, 0.18]] as const) add(ball(r, 9), '#5aa845', [x, y, z]);
    for (let i = 0; i < 9; i++) add(ball(0.058, 7), i % 3 ? '#5b6fd0' : '#7d8ee6', [Math.sin(i * 2.4) * 0.24, 0.2 + (i % 3) * 0.08, 0.06 + Math.abs(Math.cos(i * 2.4)) * 0.2]);
  },
};

/** A log with light ends, lying along the x axis. */
function log(): THREE.BufferGeometry {
  const s = new Shaper<'l'>().add('l', tube(0.17, 0.17, 0.95, 10), BARK, { turn: [0, 0, Math.PI / 2] });
  for (const x of [-0.48, 0.48]) s.add('l', tube(0.14, 0.14, 0.02, 10), SPLIT, { at: [x, 0, 0], turn: [0, 0, Math.PI / 2] });
  return s.geometry('l');
}

/** Everything that stays where it is. */
function scenery(): THREE.Mesh {
  const s = new Shaper<'f'>();
  const add: Add = (shape, color, at, turn, size) => void s.add('f', shape, color, { at, turn, size });
  const flat = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  add(flat(150, 120), '#74b55c', [MIDDLE.x, 0, MIDDLE.z]);
  for (let i = 0; i < 130; i++) {
    const a = i * 2.399;
    const r = Math.sqrt(i / 130) * 20;
    add(new THREE.CircleGeometry(0.4 + (i % 5) * 0.2, 9), ['#6aa953', '#82c067', '#8fbf63'][i % 3]!, [MIDDLE.x + Math.sin(a) * r * 1.05, 0.005, MIDDLE.z + Math.cos(a) * r * 0.75], [-Math.PI / 2, 0, 0]);
  }
  // A path of trodden earth from the gate over the bridge.
  for (let i = 0; i < 44; i++) {
    const x = FOREST_GATE.x + 1 - i * 0.6;
    const z = FOREST_GATE.z * Math.max(0, 1 - i / 14) + Math.sin(i * 0.5) * 0.25 * Math.min(1, i / 6);
    if (Math.abs(x - BROOK.x) > BROOK.half) add(new THREE.CircleGeometry(0.72 + (i % 3) * 0.08, 12), '#cfae78', [x, 0.01 + (i % 2) * 0.001, z], [-Math.PI / 2, 0, 0]);
  }
  // The brook, with stones along both sides.
  add(flat(BROOK.half * 2 + 0.7, 70), '#c9b78c', [BROOK.x, 0.014, MIDDLE.z]);
  add(flat(BROOK.half * 2, 70), '#5cc4e8', [BROOK.x, 0.02, MIDDLE.z]);
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    const z = WOODS.z0 - 8 + i * 0.75;
    if (Math.abs(z - BRIDGE.z) > BRIDGE.half + 0.3) add(ball(0.17 + (i % 4) * 0.05, 8), i % 3 ? '#a4afb9' : '#c0c9d1', [BROOK.x + side * (BROOK.half + 0.18), 0.04, z], [0, i, 0], [1.2, 0.7, 1]);
  }
  for (let i = 0; i < 9; i++) add(block(0.42, 0.09, BRIDGE.half * 2), i % 2 ? '#c98a4b' : '#dba768', [BROOK.x - 1.88 + i * 0.47, 0.03, BRIDGE.z]);
  for (const z of [BRIDGE.z - BRIDGE.half - 0.06, BRIDGE.z + BRIDGE.half + 0.06]) {
    for (const x of [-1.7, 0, 1.7]) add(tube(0.07, 0.08, 0.75, 8), BARK, [BROOK.x + x, 0.36, z]);
    add(pill(0.05, 3.5), '#c98a4b', [BROOK.x, 0.7, z], [0, 0, Math.PI / 2]);
  }
  // A hollow log to look into.
  const { x: hx, z: hz, w, d } = HOLLOW_LOG;
  add(new THREE.CylinderGeometry(d / 2, d / 2, w, 16, 1, true), BARK, [hx, d / 2 - 0.05, hz], [0, 0, Math.PI / 2]);
  add(new THREE.CylinderGeometry(d / 2 - 0.12, d / 2 - 0.12, w, 16, 1, true), '#4a2f22', [hx, d / 2 - 0.05, hz], [0, 0, Math.PI / 2]);
  for (const x of [-w / 2, w / 2]) add(ring(d / 2 - 0.06, 0.07), SPLIT, [hx + x, d / 2 - 0.05, hz], [0, Math.PI / 2, 0]);
  for (let i = 0; i < 5; i++) add(ball(0.2, 8), '#66b552', [hx - 1.1 + i * 0.5, d - 0.08, hz + (i % 2) * 0.12], [0, 0, 0], [1.4, 0.4, 1]);
  // Ferns and bushes close the clearing; the front stays low, for the view.
  const bush = (x: number, z: number, i: number) => {
    add(ball(0.75 + (i % 3) * 0.14, 9), ['#4f9a40', '#5aa84a', '#418a45'][i % 3]!, [x, 0.3, z], [0, 0, 0], [1.1, 0.8, 1]);
    if (i % 3 === 0) for (let j = 0; j < 5; j++) add(cone(0.06, 0.75, 5), '#7fc25f', [x + (j - 2) * 0.2, 0.95, z + 0.3], [0.35, 0, (2 - j) * 0.35]);
  };
  for (let i = 0; i <= 25; i++) {
    const x = WOODS.x0 - 1 + (i / 25) * (WOODS.x1 - WOODS.x0 + 2);
    if (Math.abs(x - BROOK.x) < BROOK.half + 0.7) continue;
    bush(x, WOODS.z1 + 0.9, i);
    bush(x, WOODS.z0 - 0.9, i + 1);
  }
  for (let i = 0; i <= 18; i++) {
    const z = WOODS.z0 + (i / 18) * (WOODS.z1 - WOODS.z0);
    bush(WOODS.x0 - 0.9, z, i);
    if (Math.abs(z - FOREST_GATE.z) > 1.9) bush(WOODS.x1 + 0.9, z, i + 1);
  }
  forestArch((shape, color, [x, y, z], turn, size) => add(shape, color, [FOREST_GATE.x + 0.6 + x, y, FOREST_GATE.z + z], turn, size));
  const mesh = s.mesh('f');
  mesh.receiveShadow = true;
  return mesh;
}

/** The forest. Only drawn for the half that is there. */
export class ForestView {
  readonly group = new THREE.Group();
  readonly occluders: Occluder[] = [];
  private readonly trees: { mesh: THREE.Mesh; knocks: number; shake: number }[] = [];
  private readonly logs: THREE.InstancedMesh;
  private readonly forage = new Map<ForageId, THREE.InstancedMesh>();
  private readonly glitter: THREE.InstancedMesh;
  private readonly wardrobe = new Wardrobe();
  private readonly at = new THREE.Object3D();
  private before = 0;

  constructor() {
    const shapes = [treeShape(0), treeShape(1)];
    this.group.add(scenery());
    LOG_TREES.forEach(({ x, z }, i) => {
      const mesh = new THREE.Mesh(shapes[i % 2], paint);
      mesh.position.set(x, 0, z);
      mesh.scale.setScalar(1.3);
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
      this.trees.push({ mesh, knocks: 0, shake: 0 });
      this.occluders.push({ mesh, x, z, halfWidth: 1.2, front: z + 0.6, height: 3.9 });
    });
    // The rest of the forest is out of reach.
    const spots: [number, number][] = [];
    for (let i = 0; i < 90; i++) {
      const x = WOODS.x0 - 9 + ((i * 7.31) % (WOODS.x1 - WOODS.x0 + 18));
      const z = WOODS.z0 - 2.8 - ((i * 3.7) % 13);
      if (Math.abs(x - BROOK.x) > 2.2) spots.push([x, z]);
    }
    for (let i = 0; i < 44; i++) {
      const z = WOODS.z0 - 1 + ((i * 5.3) % 24);
      const away = 2.8 + ((i * 2.9) % 9);
      if (i % 2 || Math.abs(z - FOREST_GATE.z) > 2.6) spots.push([i % 2 ? WOODS.x0 - away : WOODS.x1 + away, z]);
    }
    shapes.forEach((shape, kind) => {
      const mine = spots.filter((_, i) => i % 3 === 0 === (kind === 0));
      const mesh = new THREE.InstancedMesh(shape, paint, mine.length);
      mine.forEach(([x, z], i) => {
        this.at.position.set(x, 0, z);
        this.at.rotation.set(0, i * 1.7, 0);
        this.at.scale.setScalar(1.25 + ((i * 1.3) % 0.8));
        this.at.updateMatrix();
        mesh.setMatrixAt(i, this.at.matrix);
      });
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    });
    this.wardrobe.add('plants', this.group);
    this.logs = instanced(log(), paint, LOG_TREES.length);
    this.glitter = instanced(new THREE.PlaneGeometry(0.07, 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }), 22, false);
    this.group.add(this.logs, this.glitter);
    for (const id of FORAGE_IDS) {
      const s = new Shaper<'m'>();
      FORAGE_MODELS[id]((shape, color, at, turn, size) => void s.add('m', shape, color, { at, turn, size }));
      const mesh = instanced(s.geometry('m'), paint, MAX_FORAGE);
      this.forage.set(id, mesh);
      this.group.add(mesh);
    }
  }

  private place(mesh: THREE.InstancedMesh, x: number, y: number, z: number, turn: number, size = 1): void {
    this.at.position.set(x, y, z);
    this.at.rotation.set(0, turn, 0);
    this.at.scale.setScalar(size);
    this.at.updateMatrix();
    mesh.setMatrixAt(mesh.count++, this.at.matrix);
  }

  update(world: World, time: number): void {
    const seconds = Math.min(0.1, time - this.before);
    this.before = time;
    this.wardrobe.wear(seasonOf(world));
    for (const mesh of [this.logs, this.glitter, ...this.forage.values()]) mesh.count = 0;
    this.trees.forEach((tree, i) => {
      const knocks = world.logs[i] ?? 0;
      if (knocks < tree.knocks) tree.shake = 0.5;
      tree.knocks = knocks;
      tree.shake = Math.max(0, tree.shake - seconds);
      tree.mesh.rotation.z = Math.sin(time * 38) * tree.shake * 0.09;
      const { x, z } = LOG_TREES[i]!;
      // Lies on a branch in front, and slips a little further with every knock.
      if (knocks > 0) this.place(this.logs, x + 0.1, 1.75 + knocks * 0.15, z + 0.98, 0.25 + Math.sin(time * 38) * tree.shake * 0.2, 1.25);
    });
    for (let i = 0; i < 22; i++) {
      const length = WOODS.z1 - WOODS.z0 + 12;
      const z = WOODS.z0 - 8 + ((i * 3.7 + time * 0.9) % length);
      if (Math.abs(z - BRIDGE.z) > BRIDGE.half + 0.5) this.place(this.glitter, BROOK.x + Math.sin(i * 2.4) * 0.8, BROOK_LEVEL, z, 0);
    }
    world.forage.forEach(({ id, x, z }, i) => this.place(this.forage.get(id)!, x, 0, z, i, 1.25 + Math.sin(time * 1.7 + i) * 0.03));
    for (const mesh of [this.logs, this.glitter, ...this.forage.values()]) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
