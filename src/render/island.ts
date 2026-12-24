import * as THREE from 'three';
import { SEA_IDS } from '../data/finds';
import { CHESTS, ISLAND_GATE, ISLAND_PALMS, ISLAND_ROCKS, LAGOON, LAND, LIGHT, MAX_CORALS, REEF_GROUND, REEF_ROCKS, WRECK } from '../data/island';
import { regionOf } from '../sim/regions';
import type { GameEvent } from '../sim/step';
import type { SeaId, Slot, World } from '../sim/types';
import { palm, palmTop, SEA_LEVEL, sailingBoat } from './beach';
import { instanced } from './crops';
import type { Occluder } from './props';
import { ball, block, cone, dome, paint, pill, ring, Shaper, type Triple, tube } from './shaper';

const SAND = '#f3e0b0';
const WOOD = '#a86f3f';
const DARK_WOOD = '#6b4a35';
const ROCKS = ['#98a2ad', '#a9b3bd', '#8a949f'];
const DEEP_ROCKS = ['#5f8fa3', '#6f9fb2', '#547f95'];
const WHITE = new THREE.Color('#ffffff');
const GOLD = new THREE.Color('#ffc21a');
const SHAKE_SECONDS = 0.6;

type Add = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple, size?: Triple | number) => void;
const adder = (s: Shaper<'s'>): Add => (shape, color, at, turn, size) => void s.add('s', shape, color, { at, turn, size });
const flat: Triple = [-Math.PI / 2, 0, 0];
const lean = (i: number) => (i % 2 ? -1 : 1);

/** The outline of the land, made larger or smaller. */
function outline(grow: number, wobble = 0): THREE.Vector2[] {
  const { x0, x1, z0, z1, corner } = LAND;
  const corners = [[x1 - corner, z1 - corner], [x0 + corner, z1 - corner], [x0 + corner, z0 + corner], [x1 - corner, z0 + corner]] as const;
  return corners.flatMap(([cx, cz], quarter) =>
    Array.from({ length: 13 }, (_, i) => {
      const a = ((quarter + i / 12) * Math.PI) / 2;
      const r = corner + grow + Math.sin(a * 9) * wobble;
      return new THREE.Vector2(cx + Math.cos(a) * r, cz + Math.sin(a) * r);
    }),
  );
}
/** A flat plate with this outline. */
const plate = (points: THREE.Vector2[]) => new THREE.ShapeGeometry(new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, -p.y)))).rotateX(-Math.PI / 2);
/** The strip between two outlines at their own heights. */
function strip(inner: THREE.Vector2[], high: number, outer: THREE.Vector2[], low: number): THREE.BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  const n = inner.length;
  for (let i = 0; i < n; i++) {
    at.push(inner[i]!.x, high, inner[i]!.y, outer[i]!.x, low, outer[i]!.y);
    const [a, b] = [i * 2, ((i + 1) % n) * 2];
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const shape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/** Everything on the island that stays where it is. */
function land(): THREE.Mesh {
  const s = new Shaper<'s'>();
  const add = adder(s);
  add(plate(outline(0)), SAND, [0, 0, 0]);
  add(strip(outline(0), 0, outline(2.2), -0.4), '#e6cf9a', [0, 0, 0]);
  add(plate(outline(-2.3, 0.35)), '#a5d678', [0, 0.006, 0]);
  add(plate(outline(-3.2, 0.3)), '#93ca69', [0, 0.01, 0]);
  // The lagoon gets deeper towards the middle.
  const { x, z, r } = LAGOON;
  for (const [size, color, y] of [[r + 0.75, SAND, 0.014], [r + 0.1, '#a6ecdf', 0.02], [r * 0.82, '#5ed4d2', 0.025], [r * 0.6, '#2fb0cf', 0.03], [r * 0.38, '#1b83b5', 0.035]] as const) add(new THREE.CircleGeometry(size, 40), color, [x, y, z], flat);
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2;
    if (i % 3) add(ball(0.2 + (i % 4) * 0.06, 8), i % 2 ? ROCKS[i % 3]! : '#ffd9c4', [x + Math.sin(a) * (r + 0.55), 0.05, z + Math.cos(a) * (r + 0.55)], [0, i, 0], [1.2, 0.65, 1]);
  }
  for (const { x: rx, z: rz, r: size } of ISLAND_ROCKS) {
    add(ball(size, 9), ROCKS[0]!, [rx, size * 0.3, rz], [0.3, 0.5, 0], [1, 0.85, 0.95]);
    add(ball(size * 0.6, 8), ROCKS[1]!, [rx + size * 0.6, size * 0.25, rz + size * 0.4], [0, 1, 0]);
  }
  // Ferns and big flowers, away from where children walk most.
  for (let i = 0; i < 22; i++) {
    const a = i * 2.399 + 0.6;
    const [px, pz] = [(LAND.x0 + LAND.x1) / 2 + Math.sin(a) * (7 + (i % 4)), (LAND.z0 + LAND.z1) / 2 + Math.cos(a) * (5.6 + (i % 4) * 0.8)];
    if (Math.hypot(px - x, pz - z) < r + 1.2 || Math.hypot(px - ISLAND_GATE.x, pz - ISLAND_GATE.z) < 3) continue;
    for (let j = 0; j < 6; j++) add(ball(0.24, 7), j % 2 ? '#4f9a40' : '#66b552', [px + Math.sin(j * 1.05) * 0.2, 0.14, pz + Math.cos(j * 1.05) * 0.2], [0.9, j * 1.05, 0], [0.3, 0.12, 1.1]);
    if (i % 2) {
      const color = ['#ff6fae', '#ffb52e', '#ff6f61'][i % 3]!;
      for (let j = 0; j < 5; j++) add(ball(0.1, 7), color, [px + Math.sin(j * 1.257) * 0.11, 0.36, pz + Math.cos(j * 1.257) * 0.11], [0, 0, 0], [1, 0.5, 1]);
      add(ball(0.06, 6), '#fff3b0', [px, 0.41, pz]);
    }
  }
  // A landing stage for the boat.
  for (let i = 0; i < 6; i++) add(block(2.2, 0.08, 0.36), i % 2 ? '#c98a4b' : '#dba768', [ISLAND_GATE.x, 0.03, ISLAND_GATE.z - 0.3 + i * 0.41]);
  for (const side of [-1.12, 1.12]) for (const at of [0, 1.9]) {
    add(tube(0.09, 0.1, 1.2, 8), DARK_WOOD, [ISLAND_GATE.x + side, 0, ISLAND_GATE.z + at]);
    add(ball(0.11, 8), '#fff3dc', [ISLAND_GATE.x + side, 0.62, ISLAND_GATE.z + at]);
  }
  // Another island far away.
  add(ball(5, 14), '#86c863', [-770, -0.8, -44], [0, 0, 0], [1.7, 0.6, 1]);
  add(ball(3, 12), '#6bbb5b', [-764, -0.6, -45], [0, 0, 0], [1.3, 0.8, 1]);
  const mesh = s.mesh('s');
  mesh.receiveShadow = true;
  return mesh;
}

const SEA_MODELS: Partial<Record<SeaId, (add: Add) => void>> = {
  branchCoral(add) {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      add(pill(0.05, 0.36), '#ff6f61', [Math.sin(a) * 0.12, 0.24, Math.cos(a) * 0.12], [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5]);
      add(pill(0.035, 0.18), '#ff9a8a', [Math.sin(a) * 0.27, 0.43, Math.cos(a) * 0.27], [Math.cos(a) * 1, 0, -Math.sin(a) * 1]);
    }
  },
  fanCoral(add) {
    add(new THREE.CircleGeometry(0.36, 22), '#d6a4f0', [0, 0.42, 0]);
    for (let i = -3; i <= 3; i++) add(pill(0.022, 0.56), '#8d4fc4', [Math.sin(i * 0.36) * 0.28, 0.1 + Math.cos(i * 0.36) * 0.3, 0], [0, 0, -i * 0.36]);
  },
  brainCoral(add) {
    add(dome(0.3), '#ffb84d', [0, 0.02, 0]);
    for (let i = -2; i <= 2; i++) add(new THREE.TorusGeometry(Math.sqrt(0.09 - (i * 0.105) ** 2) + 0.005, 0.02, 5, 14, Math.PI), '#d9822b', [i * 0.105, 0.02, 0], [0, Math.PI / 2, 0]);
  },
};

/** The bottom of the lagoon. */
function reef(): THREE.Mesh {
  const s = new Shaper<'s'>();
  const add = adder(s);
  const { x0, x1, z0, z1 } = REEF_GROUND;
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  add(new THREE.PlaneGeometry(110, 90).rotateX(-Math.PI / 2), '#e2d5a6', [mx, 0, mz]);
  for (let i = 0; i < 70; i++) {
    const a = i * 2.399;
    const r = Math.sqrt(i / 70) * 22;
    add(new THREE.CircleGeometry(0.5 + (i % 5) * 0.25, 20), i % 2 ? '#d5c793' : '#eee3ba', [mx + Math.sin(a) * r, 0.005, mz + Math.cos(a) * r * 0.7], flat);
  }
  const rock = (x: number, z: number, r: number, i: number, high = 0.85) => {
    add(ball(r, 9), DEEP_ROCKS[i % 3]!, [x, r * 0.25, z], [0, i, 0], [1.1, high, 1]);
    if (i % 2) add(ball(r * 0.45, 8), ['#ff8f80', '#c78fe8', '#ffc56b', '#7fd6a0'][i % 4]!, [x + Math.sin(i) * r * 0.5, r * 0.85 * high, z + r * 0.45], [0, i, 0], [1, 0.7, 1]);
  };
  REEF_ROCKS.forEach(({ x, z, r }, i) => rock(x, z, r, i * 2 + 1));
  const kelp = (x: number, z: number, i: number) => {
    for (let j = 0; j < 3; j++) for (let k = 0; k < 5; k++) add(ball(0.26, 6), k % 2 ? '#3f9a5a' : '#55b56e', [x + j * 0.32 - 0.3 + Math.sin(k * 1.3 + i) * 0.12, 0.2 + k * 0.38, z + (j % 2) * 0.25], [0, i + k, Math.sin(k + i) * 0.4], [0.4, 1, 0.16]);
  };
  // Rocks and seaweed all around, low in front for the view.
  for (let i = 0; i <= 26; i++) {
    const x = x0 - 2 + i * 1.4;
    rock(x, z0 - 1.3, 1.3 + (i % 3) * 0.3, i, 1 + (i % 4) * 0.25);
    if (i % 3 === 0) kelp(x + 0.6, z0 - 0.2, i);
    rock(x, z1 + 1.2, 0.7 + (i % 3) * 0.12, i + 1, 0.6);
  }
  for (let i = 0; i <= 15; i++) for (const side of [-1, 1]) {
    const x = side < 0 ? x0 - 1.1 : x1 + 1.1;
    rock(x, z0 + i * 1.5, 1 + (i % 3) * 0.2, i, 1);
    if (i % 3 === 1) kelp(x - side * 0.4, z0 + i * 1.5, i);
  }
  // The old ship, half in the sand.
  const { x, z } = WRECK;
  for (let i = 0; i < 9; i++) {
    const wide = 1.55 - Math.abs(i - 3.5) * 0.12;
    add(new THREE.TorusGeometry(wide, 0.1, 6, 14, Math.PI), DARK_WOOD, [x - 3.4 + i * 0.85, 0.1, z], [0, Math.PI / 2, 0], [1, 1.1, 1]);
  }
  for (let i = 0; i < 7; i++) {
    const a = 0.35 + i * 0.4;
    add(block(i % 3 === 1 ? 4.6 : 6.9, 0.34, 0.09), i % 2 ? '#8a6246' : '#9c7152', [x + (i % 3 === 1 ? 1 : 0), 0.1 + Math.sin(a) * 1.68, z - Math.cos(a) * 1.5], [Math.PI / 2 - a + Math.PI / 2, 0, 0]);
  }
  add(tube(0.11, 0.15, 3.6, 8), DARK_WOOD, [x - 1.2, 2.5, z], [0, 0, 0.35]);
  add(block(1.5, 0.95, 0.03), '#d9e6df', [x - 2.5, 3.1, z], [0, 0, 0.35]);
  add(new THREE.TorusGeometry(0.5, 0.07, 7, 18), WOOD, [x + 3.4, 1.6, z + 0.6], [0, 0.9, 0]);
  for (let i = 0; i < 3; i++) add(pill(0.03, 0.95), WOOD, [x + 3.4, 1.6, z + 0.6], [0, 0.9, i * 1.047]);
  // Shells of the clams and the box of the chest; their lids move.
  for (const chest of CHESTS) {
    if (chest.kind === 'clam') {
      add(dome(0.6), '#a87cc7', [chest.x, 0.3, chest.z], [Math.PI, 0, 0], [1, 0.5, 0.85]);
      add(ball(0.42, 12), '#ffc4d8', [chest.x, 0.27, chest.z], [0, 0, 0], [1.1, 0.25, 0.9]);
    } else {
      add(block(1.05, 0.5, 0.65), '#8a5a35', [chest.x, 0.25, chest.z]);
      for (const side of [-0.38, 0.38]) add(block(0.1, 0.52, 0.68), '#ffc93c', [chest.x + side, 0.25, chest.z]);
    }
  }
  const mesh = s.mesh('s');
  mesh.castShadow = false;
  return mesh;
}

/** The upper half of a clam or a chest, hinged at the back. */
function lid(kind: 'clam' | 'chest'): THREE.Mesh {
  const s = new Shaper<'s'>();
  const add = adder(s);
  if (kind === 'clam') {
    add(dome(0.6), '#c9a2e0', [0, 0, 0.45], [0, 0, 0], [1, 0.6, 0.85]);
    for (let i = -2; i <= 2; i++) add(pill(0.035, 0.6), '#e3ccf0', [i * 0.16, 0.27 - Math.abs(i) * 0.05, 0.5], [Math.PI / 2 + 0.15, 0, 0]);
  } else {
    add(new THREE.CylinderGeometry(0.33, 0.33, 1.05, 14, 1, false, -Math.PI / 2, Math.PI), '#a86f3f', [0, 0, 0.32], [0, 0, Math.PI / 2], [0.8, 1, 1]);
    for (const side of [-0.38, 0.38]) add(new THREE.TorusGeometry(0.32, 0.04, 6, 14, Math.PI), '#ffc93c', [side, 0, 0.32], [0, Math.PI / 2, 0], [1, 0.84, 1]);
    add(block(0.18, 0.2, 0.06), '#ffdf70', [0, 0.02, 0.67]);
  }
  return s.mesh('s');
}

const bananas = (): THREE.BufferGeometry => {
  const s = new Shaper<'s'>();
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    s.add('s', pill(0.055, 0.22), i % 2 ? '#ffd93d' : '#f7c92a', { at: [Math.sin(a) * 0.1, -0.12, Math.cos(a) * 0.1], turn: [-Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45] });
  }
  return s.add('s', ball(0.07, 7), '#7d5f3a', { at: [0, 0.04, 0] }).geometry('s');
};
const coconuts = (): THREE.BufferGeometry => {
  const s = new Shaper<'s'>();
  for (let i = 0; i < 2; i++) s.add('s', ball(0.16, 10), i ? '#7d4f2b' : '#8f5d35', { at: [i * 0.26 - 0.13, -0.08, 0.04 * i] });
  return s.geometry('s');
};
const littleFish = (): THREE.BufferGeometry =>
  new Shaper<'s'>()
    .add('s', ball(0.16, 9), '#ffffff', { size: [0.45, 0.8, 1.2] })
    .add('s', cone(0.12, 0.18, 6), '#ffffff', { at: [0, 0, -0.24], turn: [Math.PI / 2, 0, 0], size: [0.3, 1, 1] })
    .geometry('s');
const FISH_COLORS = ['#ff8a3d', '#ffd93d', '#4cc9f0', '#ff6fae', '#7bc950'];
const FISHES = 15;
const RAYS = 14;
const BUBBLES = 30;

const still = (opacity: number, color = '#ffffff') => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });

/** The island and the reef below its lagoon. Only drawn for the half that is there. */
export class IslandView {
  readonly island = new THREE.Group();
  readonly reef = new THREE.Group();
  readonly occluders: Occluder[] = [];
  private readonly boat = sailingBoat();
  private readonly foam = new THREE.Mesh(strip(outline(0.5, 0.12), 0, outline(0.95, 0.2), 0), still(0.75));
  private readonly ripples = new THREE.Mesh(ring(LAGOON.r * 0.55, 0.03).rotateX(Math.PI / 2), still(0.6));
  private readonly palms: THREE.Mesh[] = [];
  private readonly shakes = ISLAND_PALMS.map(() => 0);
  private readonly fruit = { coconut: instanced(coconuts(), paint, ISLAND_PALMS.length), banana: instanced(bananas(), paint, ISLAND_PALMS.length) };
  private readonly corals = new Map<SeaId, THREE.InstancedMesh>();
  private readonly lids = CHESTS.map(({ kind }) => lid(kind));
  private readonly treasure = instanced(ball(0.15, 12), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, emissive: '#fff0d8', emissiveIntensity: 0.4 }), CHESTS.length);
  private readonly fish = instanced(littleFish(), new THREE.MeshStandardMaterial({ roughness: 0.6 }), FISHES);
  private readonly spots = instanced(new THREE.CircleGeometry(1, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c9fff2', transparent: true, opacity: 0.16, depthWrite: false }), RAYS);
  private readonly bubbles = instanced(ball(0.08, 8), new THREE.MeshBasicMaterial({ color: '#e6fbff', transparent: true, opacity: 0.65, depthWrite: false }), BUBBLES);
  private readonly beam: THREE.Mesh;
  private readonly at = new THREE.Object3D();
  private readonly tint = new THREE.Color();

  constructor() {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 160).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3fb6e0', roughness: 0.35, transparent: true, opacity: 0.86 }));
    sea.position.set((LAND.x0 + LAND.x1) / 2, SEA_LEVEL, -10);
    this.boat.rotation.y = Math.PI / 2 - 0.25;
    this.ripples.position.set(LAGOON.x, 0.045, LAGOON.z);
    this.island.add(land(), sea, this.foam, this.ripples, this.boat, ...Object.values(this.fruit));
    ISLAND_PALMS.forEach(({ x, z }, i) => {
      const mesh = new THREE.Mesh(palm(lean(i), false), paint);
      mesh.position.set(x, 0, z);
      mesh.castShadow = true;
      this.palms.push(mesh);
      this.island.add(mesh);
      this.occluders.push({ mesh, x, z, halfWidth: 1.4, front: z + 0.6, height: 4.8 });
    });
    for (const id of SEA_IDS) {
      const model = SEA_MODELS[id];
      if (!model) continue;
      const s = new Shaper<'s'>();
      model(adder(s));
      this.corals.set(id, instanced(s.geometry('s'), paint, MAX_CORALS));
    }
    this.lids.forEach((mesh, i) => mesh.position.set(CHESTS[i]!.x, CHESTS[i]!.kind === 'clam' ? 0.32 : 0.5, CHESTS[i]!.z - (CHESTS[i]!.kind === 'clam' ? 0.45 : 0.32)));
    // Sunlight falls in where the way up is.
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.5, 9, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#d8fff6', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    this.beam.position.set(LIGHT.x, 4.5, LIGHT.z);
    // Whoever looks through it from close by would only see white.
    this.beam.onBeforeRender = (_renderer, _scene, camera) => {
      const free = THREE.MathUtils.smoothstep(camera.position.z - LIGHT.z, 3, 7);
      (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.045 * free;
    };
    const glow = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28).rotateX(-Math.PI / 2), still(0.3, '#f2fff0'));
    glow.position.set(LIGHT.x, 0.02, LIGHT.z);
    this.spots.castShadow = this.bubbles.castShadow = false;
    this.reef.add(reef(), ...this.corals.values(), ...this.lids, this.treasure, this.fish, this.spots, this.bubbles, glow, this.beam);
  }

  onEvent(event: GameEvent): void {
    if (event.type === 'shaken') this.shakes[event.palm] = SHAKE_SECONDS;
  }

  private put(mesh: THREE.InstancedMesh, x: number, y: number, z: number, turn = 0, size: number | Triple = 1): void {
    this.at.position.set(x, y, z);
    this.at.rotation.set(0, turn, 0);
    if (typeof size === 'number') this.at.scale.setScalar(size);
    else this.at.scale.set(...size);
    this.at.updateMatrix();
    mesh.setMatrixAt(mesh.count++, this.at.matrix);
  }

  update(world: World, time: number, seconds: number, swimmerAt: (slot: Slot) => THREE.Vector3 | null): void {
    const meshes = [...Object.values(this.fruit), ...this.corals.values(), this.treasure, this.fish, this.spots, this.bubbles];
    for (const mesh of meshes) mesh.count = 0;
    this.foam.position.y = SEA_LEVEL + 0.03 + Math.sin(time * 0.9) * 0.02;
    this.boat.position.set(ISLAND_GATE.x + 2.9, SEA_LEVEL + Math.sin(time * 1.3) * 0.04, ISLAND_GATE.z + 2.1);
    this.boat.rotation.z = Math.sin(time * 0.9) * 0.04;
    const wave = (time * 0.25) % 1;
    this.ripples.scale.setScalar(0.4 + wave * 1.2);
    (this.ripples.material as THREE.MeshBasicMaterial).opacity = (1 - wave) * 0.5;
    ISLAND_PALMS.forEach(({ x, z, fruit }, i) => {
      this.shakes[i] = Math.max(0, this.shakes[i]! - seconds);
      const swing = Math.sin(time * 0.8 + i) * 0.012 + Math.sin(this.shakes[i]! * 38) * 0.09 * (this.shakes[i]! / SHAKE_SECONDS);
      this.palms[i]!.rotation.z = swing;
      if (!world.palms[i]) return;
      const [tx, ty] = palmTop(lean(i));
      for (const side of [-1, 1]) this.put(this.fruit[fruit], x + tx + side * 0.24 - swing * ty, ty - 0.1, z + 0.28, side);
    });
    world.corals.forEach(({ id, golden, x, z }, i) => {
      const mesh = this.corals.get(id);
      if (!mesh) return;
      mesh.setColorAt(mesh.count, golden ? GOLD : WHITE);
      this.put(mesh, x, 0.02 + Math.abs(Math.sin(time * 1.6 + i)) * 0.06, z, Math.sin(time * 0.6 + i) * 0.4, 1.35);
    });
    world.chests.forEach((full, i) => {
      const { kind, x, z } = CHESTS[i]!;
      // Full ones breathe a little; empty ones stay wide open.
      const open = full ? 0.35 + Math.sin(time * 1.5 + i) * 0.12 : 1.15;
      this.lids[i]!.rotation.x += (-open - this.lids[i]!.rotation.x) * (1 - Math.exp(-7 * seconds));
      if (!full) return;
      this.treasure.setColorAt(this.treasure.count, kind === 'clam' ? WHITE : GOLD);
      this.put(this.treasure, x, kind === 'clam' ? 0.42 : 0.54, z + 0.12, 0, kind === 'clam' ? 1 : [2.2, 0.7, 1.2]);
    });
    const middle = { x: (REEF_GROUND.x0 + REEF_GROUND.x1) / 2, z: (REEF_GROUND.z0 + REEF_GROUND.z1) / 2 };
    for (let i = 0; i < FISHES; i++) {
      // Small shoals on their own rounds.
      const shoal = i % 3;
      const a = (time * (0.16 + shoal * 0.05) + shoal * 2.1 + Math.floor(i / 3) * 0.13) * (shoal === 1 ? -1 : 1);
      const [rx, rz] = [6 + shoal * 3.6, 4 + shoal * 2];
      this.fish.setColorAt(this.fish.count, this.tint.set(FISH_COLORS[shoal + (i % 2 ? 2 : 0)]!));
      const heading = Math.atan2(Math.cos(a) * rx, -Math.sin(a) * rz) + (shoal === 1 ? Math.PI : 0);
      this.put(this.fish, middle.x + Math.sin(a) * rx, 1.1 + shoal * 0.5 + Math.sin(time * 1.4 + i * 2) * 0.18, middle.z + Math.cos(a) * rz + (i % 4) * 0.35, heading + Math.sin(time * 9 + i) * 0.12, 1 + (i % 3) * 0.2);
    }
    for (let i = 0; i < RAYS; i++) this.put(this.spots, middle.x + Math.sin(i * 2.4 + time * 0.07) * (3 + i), 0.03, middle.z + Math.cos(i * 2.4 + time * 0.09) * (2 + i * 0.6), i, [1 + Math.sin(time * 0.8 + i) * 0.3, 1, 0.55 + Math.cos(time * 0.6 + i) * 0.2]);
    const bubble = (x: number, z: number, from: number, i: number, speed: number) => {
      const rise = (time * speed + i * 0.37) % 1;
      this.put(this.bubbles, x + Math.sin(time * 2 + i * 1.9) * 0.12, from + rise * 2.6, z, 0, (0.6 + (i % 3) * 0.3) * Math.sin(Math.min(1, rise * 6) * 1.57) * (1 - rise * 0.4));
    };
    for (let i = 0; i < 8; i++) bubble(LIGHT.x + Math.sin(i * 2.4) * 0.8, LIGHT.z + Math.cos(i * 2.4) * 0.6, 0.1, i, 0.3);
    CHESTS.forEach(({ x, z }, i) => world.chests[i] && [0, 1, 2].forEach((n) => bubble(x + n * 0.1, z, 0.6, i * 3 + n, 0.35)));
    for (const slot of [0, 1] as Slot[]) {
      const swimmer = swimmerAt(slot);
      if (swimmer && regionOf(swimmer.x) === 'reef') for (let i = 0; i < 4; i++) bubble(swimmer.x, swimmer.z + 0.2, 1.3, i + slot * 4, 0.45);
    }
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
