import * as THREE from 'three';
import { CRYSTALS, HOLE, LAKE, MAX_CRYSTALS, PINES, RUN, SLEDGE_STAND, SNOW_GATE, SNOWMAN_SPOTS, SPRING, STARS, VALLEY } from '../data/snow';
import { HOP_TICKS } from '../sim/players';
import type { Slot, World } from '../sim/types';
import { hatMesh } from './avatar';
import { instanced } from './crops';
import { cableStation } from './mountains';
import type { Occluder } from './props';
import { ball, block, cone, paint, pill, ring, Shaper, star, type Triple, tube } from './shaper';

const SNOWS = ['#e6eff8', '#d7e4f1', '#f1f6fb'];
const ROCKS = ['#98a2ad', '#a9b3bd', '#8a949f'];
const WOOD = '#a86f3f';
const DARK_WOOD = '#6b4226';

type Add = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple, size?: Triple | number) => void;
const adder = (s: Shaper<'s'>): Add => (shape, color, at, turn, size) => void s.add('s', shape, color, { at, turn, size });
const flat: Triple = [-Math.PI / 2, 0, 0];

/** A pine with snow on its branches. */
function pine(): THREE.BufferGeometry {
  const s = new Shaper<'s'>();
  const add = adder(s);
  add(tube(0.16, 0.22, 1, 8), DARK_WOOD, [0, 0.5, 0]);
  for (let i = 0; i < 3; i++) {
    add(cone(1.05 - i * 0.24, 1.15, 11), ['#3f7f5a', '#4a8f66', '#599f74'][i]!, [0, 1.35 + i * 0.65, 0]);
    add(cone(0.72 - i * 0.18, 0.72, 11), '#ffffff', [0, 1.62 + i * 0.65, 0]);
  }
  return s.geometry('s');
}

function sledge(add: Add, [x, y, z]: Triple, turn = 0): void {
  const put = (shape: THREE.BufferGeometry, color: string, [px, py, pz]: Triple, own: Triple = [0, 0, 0]) =>
    add(shape, color, [x + px * Math.cos(turn) + pz * Math.sin(turn), y + py, z - px * Math.sin(turn) + pz * Math.cos(turn)], [own[0], own[1] + turn, own[2]]);
  for (const i of [-1, 0, 1]) put(block(0.2, 0.05, 1.15), i ? WOOD : '#e4572e', [i * 0.22, 0.27, 0]);
  for (const side of [-1, 1]) {
    put(block(0.05, 0.05, 1.2), '#5c6b7a', [side * 0.27, 0.04, -0.02]);
    put(ball(0.05, 7), '#5c6b7a', [side * 0.27, 0.13, 0.62]);
    for (const pz of [-0.38, 0.38]) put(block(0.05, 0.22, 0.06), DARK_WOOD, [side * 0.27, 0.15, pz]);
  }
}

/** Everything in the valley that stays where it is. */
function valley(): THREE.Mesh {
  const s = new Shaper<'s'>();
  const add = adder(s);
  const middle = { x: (VALLEY.x0 + VALLEY.x1) / 2, z: (VALLEY.z0 + VALLEY.z1) / 2 };
  add(new THREE.PlaneGeometry(100, 110).rotateX(-Math.PI / 2), SNOWS[0]!, [middle.x, 0, middle.z]);
  for (let i = 0; i < 90; i++) {
    const a = i * 2.399;
    const r = Math.sqrt(i / 90) * 21;
    add(new THREE.CircleGeometry(0.6 + (i % 5) * 0.28, 10), SNOWS[1 + (i % 2)]!, [middle.x + Math.sin(a) * r, 0.004, middle.z + Math.cos(a) * r * 0.75], flat);
  }
  // The lake, its cracks, and the hole for fishing.
  add(new THREE.CircleGeometry(LAKE.r + 0.35, 40), '#f6fafd', [LAKE.x, 0.008, LAKE.z], flat);
  add(new THREE.CircleGeometry(LAKE.r, 40), '#a9dcf0', [LAKE.x, 0.012, LAKE.z], flat);
  add(new THREE.CircleGeometry(LAKE.r * 0.72, 36), '#bbe6f5', [LAKE.x + 0.4, 0.015, LAKE.z + 0.3], flat);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = 1.6 + (i % 4) * 0.95;
    add(new THREE.PlaneGeometry(0.05, 0.9 + (i % 3) * 0.5).rotateX(-Math.PI / 2), '#eefaff', [LAKE.x + Math.sin(a) * r, 0.02, LAKE.z + Math.cos(a) * r], [0, a * 1.7, 0]);
  }
  add(new THREE.CircleGeometry(HOLE.r, 22), '#2f7fa8', [HOLE.x, 0.022, HOLE.z], flat);
  for (let i = 0; i < 11; i++) add(ball(0.17, 7), '#ffffff', [HOLE.x + Math.sin(i * 0.571) * HOLE.r, 0.05, HOLE.z + Math.cos(i * 0.571) * HOLE.r], [0, i, 0], [1.3, 0.7, 1]);
  // The hot spring between warm stones.
  add(new THREE.CircleGeometry(SPRING.r + 0.5, 30), '#b9a68f', [SPRING.x, 0.01, SPRING.z], flat);
  add(new THREE.CircleGeometry(SPRING.r, 30), '#5fd0cf', [SPRING.x, 0.05, SPRING.z], flat);
  add(new THREE.CircleGeometry(SPRING.r * 0.65, 26), '#8be4dc', [SPRING.x, 0.054, SPRING.z], flat);
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2;
    add(ball(0.3 + (i % 3) * 0.06, 8), ROCKS[i % 3]!, [SPRING.x + Math.sin(a) * (SPRING.r + 0.2), 0.06, SPRING.z + Math.cos(a) * (SPRING.r + 0.2)], [0, i, 0], [1.2, 0.6, 1]);
  }
  for (const { x, z } of SNOWMAN_SPOTS) {
    add(ball(0.75, 14), '#ffffff', [x, 0, z], [0, 0, 0], [1, 0.22, 1]);
    for (let i = 0; i < 8; i++) add(pill(0.03, 0.22), WOOD, [x + Math.sin(i * 0.785) * 0.95, 0.03, z + Math.cos(i * 0.785) * 0.95], [Math.PI / 2, i * 0.785 + Math.PI / 2, 0]);
  }
  // The stand with sledges, below the hill.
  const { x: sx, z: sz } = SLEDGE_STAND;
  for (const side of [-1, 1]) add(tube(0.08, 0.1, 1.7, 8), WOOD, [sx + side * 1.1, 0.85, sz - 0.7]);
  add(block(2.6, 0.5, 0.1), '#4cc9f0', [sx, 1.65, sz - 0.7]);
  add(star(0.17), '#ffc93c', [sx, 1.65, sz - 0.64]);
  for (const side of [-1, 1]) sledge(add, [sx + side * 0.45, 0, sz - 0.7], side * 0.15);
  // High snow at the back and the sides; low in front, for the view.
  for (let i = 0; i <= 28; i++) {
    const x = VALLEY.x0 - 3 + i * 1.3;
    add(ball(1.6 + (i % 3) * 0.25, 9), SNOWS[i % 3]!, [x, 0.45, VALLEY.z0 - 1.9], [0, i, 0], [1.1, 1 + (i % 4) * 0.12, 1]);
    if (i % 2) add(ball(1.5 + (i % 4) * 0.2, 8), i % 4 === 1 ? ROCKS[i % 3]! : '#ffffff', [x + 0.4, 1.7, VALLEY.z0 - 3.4], [0, i, 0]);
    if (Math.abs(x - SNOW_GATE.x) > 2.2) add(ball(0.8 + (i % 3) * 0.1, 8), SNOWS[i % 3]!, [x, 0.08, VALLEY.z1 + 1], [0, i, 0], [1.2, 0.6, 1]);
  }
  for (let i = 0; i <= 17; i++) {
    const z = VALLEY.z0 + (i / 17) * (VALLEY.z1 - VALLEY.z0 + 1);
    const high = 1 - i / 30;
    for (const side of [-1, 1]) add(ball(1.15 + (i % 3) * 0.18, 8), SNOWS[(i + 1) % 3]!, [side < 0 ? VALLEY.x0 - 1.1 : VALLEY.x1 + 1.1, 0.35 * high, z], [0, i, 0], [1, 1.1 * high, 1]);
  }
  for (let i = 0; i < 11; i++) {
    const [x, z] = [VALLEY.x0 - 12 + i * 5.4, VALLEY.z0 - 10 - (i % 3) * 5];
    const h = 10 + ((i * 3.7) % 7);
    add(cone(h * 0.66, h, 8), ['#a9b9cc', '#9aabc0', '#b7c5d6'][i % 3]!, [x, h / 2 - 0.5, z], [0, i, 0]);
    add(cone(h * 0.4, h * 0.6, 8), '#ffffff', [x, h * 0.71 - 0.5, z], [0, i, 0]);
  }
  cableStation((shape, color, [x, y, z], turn, size) => add(shape, color, [SNOW_GATE.x + x, y, SNOW_GATE.z + 1.7 + z], turn, size), 1);
  const mesh = s.mesh('s');
  mesh.receiveShadow = true;
  return mesh;
}

/** The hill for sledging, with trees on both sides. */
function hill(): THREE.Group {
  const s = new Shaper<'s'>();
  const add = adder(s);
  const middle = (RUN.x0 + RUN.x1) / 2;
  const length = RUN.start - RUN.end;
  const centre = (RUN.start + RUN.end) / 2;
  add(new THREE.PlaneGeometry(90, length + 90).rotateX(-Math.PI / 2), SNOWS[1]!, [middle, 0, centre]);
  add(new THREE.PlaneGeometry(RUN.x1 - RUN.x0, length + 24).rotateX(-Math.PI / 2), SNOWS[2]!, [middle, 0.006, centre]);
  for (let i = 0; i < 100; i++) {
    const z = RUN.start + 8 - i * 1.45;
    add(new THREE.PlaneGeometry(0.12, 1.1).rotateX(-Math.PI / 2), '#cfdeed', [middle + Math.sin(i * 2.4) * 4.4, 0.012, z]);
    if (i % 2) for (const side of [-1, 1]) add(ball(0.75 + (i % 3) * 0.15, 7), SNOWS[i % 3]!, [middle + side * (5.9 + (i % 3) * 0.15), 0.05, z], [0, i, 0], [1, 0.6, 1.3]);
    // Flags show the way.
    if (i % 12 === 4)
      for (const side of [-1, 1]) {
        add(tube(0.03, 0.03, 1.3, 6), '#7d8794', [middle + side * 5.2, 0.65, z]);
        add(block(0.45, 0.28, 0.02), side < 0 ? '#e4572e' : '#4cc9f0', [middle + side * 5.2 - side * 0.24, 1.15, z]);
      }
  }
  for (const [z, color] of [[RUN.start + 1.5, '#4cc9f0'], [RUN.end + 1, '#ffc93c']] as const) {
    for (const side of [-1, 1]) add(tube(0.12, 0.14, 3.2, 8), WOOD, [middle + side * 4.6, 1.6, z]);
    for (let i = 0; i < 12; i++) add(block(0.78, 0.5, 0.08), i % 2 ? '#ffffff' : color, [middle - 4.2 + i * 0.765, 3.1, z]);
  }
  const ground = s.mesh('s');
  ground.castShadow = false;
  const shape = pine();
  const trees = new THREE.InstancedMesh(shape, paint, RUN.trees.length + 90);
  const at = new THREE.Object3D();
  const put = (i: number, x: number, z: number, size: number) => {
    at.position.set(x, 0, z);
    at.rotation.y = i;
    at.scale.setScalar(size);
    at.updateMatrix();
    trees.setMatrixAt(i, at.matrix);
  };
  RUN.trees.forEach(({ x, z }, i) => put(i, x, z, 0.62));
  for (let i = 0; i < 90; i++) put(RUN.trees.length + i, middle + (i % 2 ? 1 : -1) * (8 + ((i * 3.7) % 9)), RUN.start + 6 - i * 1.65, 0.95 + ((i * 1.3) % 0.6));
  trees.computeBoundingSphere();
  const group = new THREE.Group();
  group.add(ground, trees);
  return group;
}

/** Eyes, nose, buttons and arms, for three balls of the usual size. */
function snowmanFace(): THREE.BufferGeometry {
  const s = new Shaper<'s'>();
  const add = adder(s);
  // Measured from the middle of the head, with radius 1.
  for (const side of [-1, 1]) add(ball(0.13, 8), '#2f2f3a', [side * 0.34, 0.2, 0.92]);
  add(cone(0.15, 0.8, 8), '#f58220', [0, -0.03, 1.25], [Math.PI / 2, 0, 0]);
  for (let i = -2; i <= 2; i++) add(ball(0.07, 6), '#2f2f3a', [i * 0.17, -0.42 + Math.abs(i) * 0.08, 0.86]);
  return s.geometry('s');
}

const flakeShape = (): THREE.BufferGeometry => {
  const s = new Shaper<'s'>();
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3;
    s.add('s', pill(0.035, 0.42), '#ffffff', { turn: [0, 0, a] });
    for (const end of [-1, 1]) for (const lean of [-0.6, 0.6]) s.add('s', pill(0.024, 0.1), '#ffffff', { at: [-Math.sin(a) * 0.17 * end + Math.cos(a) * lean * 0.08, Math.cos(a) * 0.17 * end + Math.sin(a) * lean * 0.08, 0], turn: [0, 0, a - lean * end] });
  }
  return s.geometry('s');
};

/** Light that fades towards all its edges. */
function softLight(w: number, h: number, color: string): THREE.BufferGeometry {
  const shape = new THREE.PlaneGeometry(w, h, 28, 8);
  const at = shape.getAttribute('position');
  const colors = new Float32Array(at.count * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < at.count; i++) {
    const [u, v] = [at.getX(i) / w + 0.5, at.getY(i) / h + 0.5];
    const k = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * (0.75 + 0.25 * Math.sin(u * 26));
    c.toArray(colors, i * 3);
    for (let j = 0; j < 3; j++) colors[i * 3 + j]! *= k;
    at.setY(i, at.getY(i) + Math.sin(u * 9) * h * 0.12);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return shape;
}

interface Built {
  key: string;
  group: THREE.Group;
}

/** The valley and the hill. Only drawn for the half that is there. */
export class SnowView {
  readonly valley = new THREE.Group();
  readonly hill = hill();
  readonly occluders: Occluder[] = [];
  private readonly crystals = instanced(flakeShape(), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, emissive: '#5f7f9f', emissiveIntensity: 0.35 }), MAX_CRYSTALS);
  private readonly balls = instanced(ball(1, 16), new THREE.MeshStandardMaterial({ color: '#f6fafe', roughness: 0.9 }), 2 + SNOWMAN_SPOTS.length * 5);
  private readonly steam = instanced(ball(0.3, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, depthWrite: false }), 9);
  private readonly lights: THREE.Mesh[] = [];
  private readonly sledges: THREE.Mesh;
  private readonly sledgeB: THREE.Mesh;
  private readonly stars: THREE.InstancedMesh[];
  private readonly snowmen: Built[] = SNOWMAN_SPOTS.map(() => ({ key: '', group: new THREE.Group() }));
  private readonly face = snowmanFace();
  private readonly at = new THREE.Object3D();
  private readonly tint = new THREE.Color();

  constructor() {
    this.valley.add(valley(), this.crystals, this.balls, this.steam, ...this.snowmen.map((s) => s.group));
    this.steam.castShadow = false;
    const shape = pine();
    for (const { x, z } of PINES) {
      const mesh = new THREE.Mesh(shape, paint);
      mesh.position.set(x, 0, z);
      mesh.castShadow = mesh.receiveShadow = true;
      this.valley.add(mesh);
      this.occluders.push({ mesh, x, z, halfWidth: 1, front: z + 0.6, height: 3.2 });
    }
    // Northern lights: they hang behind the valley, and shine in the ice.
    for (const [color, x, y, z, flatly] of [['#6dffc4', -536, 6, -17, false], ['#b48cff', -524, 6.5, -18, false], ['#6dffc4', LAKE.x - 1, 0.03, LAKE.z - 0.8, true], ['#b48cff', LAKE.x + 1.2, 0.032, LAKE.z + 1.2, true]] as const) {
      const shapeOf = flatly ? softLight(8, 2.6, color).rotateX(-Math.PI / 2) : softLight(19, 7, color);
      const mesh = new THREE.Mesh(shapeOf, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      mesh.position.set(x, y, z);
      this.lights.push(mesh);
      this.valley.add(mesh);
    }
    const make = () => {
      const s = new Shaper<'s'>();
      sledge(adder(s), [0, 0, 0]);
      return s.mesh('s');
    };
    this.sledges = make();
    this.sledgeB = make();
    const gold = new THREE.MeshStandardMaterial({ color: '#ffc93c', emissive: '#c98a00', emissiveIntensity: 0.5, roughness: 0.4 });
    this.stars = [0, 1].map(() => instanced(star(0.42).scale(1, 1, 6), gold, STARS[0]!.length, false));
    this.hill.add(this.sledges, this.sledgeB, ...this.stars);
  }

  /** Everybody has their own stars on the hill. */
  showStars(slot: Slot | null): void {
    this.stars.forEach((mesh, i) => (mesh.visible = i === slot && mesh.count > 0));
  }

  private put(mesh: THREE.InstancedMesh, x: number, y: number, z: number, turn: number, size: number | Triple): void {
    this.at.position.set(x, y, z);
    this.at.rotation.set(0, turn, 0);
    if (typeof size === 'number') this.at.scale.setScalar(size);
    else this.at.scale.set(...size);
    this.at.updateMatrix();
    mesh.setMatrixAt(mesh.count++, this.at.matrix);
  }

  update(world: World, time: number, dark: number, riderAt: (slot: Slot) => THREE.Vector3 | null): void {
    const meshes = [this.crystals, this.balls, this.steam, ...this.stars];
    for (const mesh of meshes) mesh.count = 0;
    world.crystals.forEach(({ id, golden, x, z }, i) => {
      this.crystals.setColorAt(this.crystals.count, id === 'rainbowFlake' && !golden ? this.tint.setHSL((time * 0.15) % 1, 0.8, 0.75) : this.tint.set(golden ? '#ffc21a' : CRYSTALS[id].color));
      this.put(this.crystals, x, 0.42 + Math.sin(time * 2 + i) * 0.05, z, time * 0.9 + i, 1.15);
    });
    for (const { x, z, r } of world.snowballs) this.put(this.balls, x, r * 0.92, z, 0, r);
    world.snowmen.forEach((snowman, i) => this.build(i, snowman, SNOWMAN_SPOTS[i]!));
    for (let i = 0; i < 9; i++) {
      const phase = (time * 0.22 + i / 9) % 1;
      this.put(this.steam, SPRING.x + Math.sin(i * 2.4) * 1.5, 0.2 + phase * 2, SPRING.z + Math.cos(i * 2.4) * 1.2, 0, (0.5 + phase) * Math.sin(phase * Math.PI) + 0.001);
    }
    this.lights.forEach((mesh, i) => {
      (mesh.material as THREE.MeshBasicMaterial).opacity = dark * (i < 2 ? 0.55 : 0.2) * (1 + Math.sin(time * 0.5 + i * 1.7) * 0.25);
      mesh.visible = dark > 0.05;
      mesh.position.x += Math.sin(time * 0.3 + i) * 0.002;
    });
    for (const slot of [0, 1] as Slot[]) this.ride(world, slot, time, riderAt(slot));
    for (const mesh of meshes) {
      if (!this.stars.includes(mesh)) mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private ride(world: World, slot: Slot, time: number, at: THREE.Vector3 | null): void {
    const player = world.players.find((p) => p.slot === slot);
    const mesh = slot === 0 ? this.sledges : this.sledgeB;
    const ride = player?.sledge;
    mesh.visible = !!ride && at !== null;
    if (!player || !ride || !at) return;
    mesh.position.set(at.x, Math.sin((player.hopTicks / HOP_TICKS) * Math.PI) * 0.8, at.z);
    mesh.rotation.set(0, player.facing, 0);
    STARS[ride.course]!.forEach(({ x, z }, i) => {
      if (!ride.stars.includes(i)) this.put(this.stars[slot]!, x, 0.8 + Math.sin(time * 3 + i) * 0.1, z, time * 2 + i, 1);
    });
  }

  /** The balls from large to small, and with three of them a face and a hat. */
  private build(index: number, { balls, hat, next = [] }: World['snowmen'][number], { x, z }: { x: number; z: number }): void {
    const sizes = [...balls].sort((a, b) => b - a);
    next.forEach((r, i) => this.put(this.balls, x - 0.75 + i * 1.5, r * 0.88, z + 0.85, 0, r));
    let y = 0.1;
    let head = 0;
    for (const r of sizes) {
      this.put(this.balls, x, y + r * 0.88, z, 0, r);
      head = y + r * 0.88;
      y += r * 1.5;
    }
    const built = this.snowmen[index]!;
    const key = sizes.length === 3 ? `${sizes.join()}|${hat}` : '';
    if (key === built.key) return;
    built.key = key;
    for (const child of [...built.group.children] as THREE.Mesh[]) {
      if (child.geometry !== this.face) child.geometry.dispose();
      built.group.remove(child);
    }
    if (!key) return;
    built.group.position.set(x, head, z);
    built.group.scale.setScalar(sizes[2]!);
    built.group.add(new THREE.Mesh(this.face, paint));
    if (hat !== null) built.group.add(hatMesh(hat));
    const s = new Shaper<'s'>();
    const middle = (0.1 + sizes[0]! * 1.5 + sizes[1]! * 0.88 - head) / sizes[2]!;
    const wide = sizes[1]! / sizes[2]!;
    for (const side of [-1, 1]) s.add('s', pill(0.07, 1.1), DARK_WOOD, { at: [side * (wide + 0.35), middle + 0.35, 0], turn: [0, 0, -side * 1] });
    for (const dy of [-0.35, 0.05, 0.45]) s.add('s', ball(0.1, 7), '#2f2f3a', { at: [0, middle + dy * wide, wide * Math.sqrt(1 - dy * dy)] });
    s.add('s', ring(0.62, 0.17), '#e4572e', { at: [0, -0.75, 0], turn: [Math.PI / 2, 0, 0] });
    built.group.add(s.mesh('s'));
  }
}
