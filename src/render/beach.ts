import * as THREE from 'three';
import { BEACH_GATE, JETTY, MAX_SHELLS, PALMS, ROCKS, SAND, SHORE } from '../data/beach';
import { BEACH_BOAT } from '../data/island';
import { SHELL_IDS } from '../data/finds';
import type { ShellId, World } from '../sim/types';
import { instanced } from './crops';
import type { Occluder } from './props';
import { ball, block, cone, dome, paint, pill, ring, Shaper, star, type Triple, tube } from './shaper';

/** How high the sea stands against the sand. */
export const SEA_LEVEL = -0.12;
const MIDDLE = (SAND.x0 + SAND.x1) / 2;
const SAND_COLOR = '#f3e0b0';
const WOOD = '#c98a4b';
const DARK_WOOD = '#7d4f2b';
const WHITE = new THREE.Color('#ffffff');
const GOLD = new THREE.Color('#ffc93c');

type Add = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple, size?: Triple | number) => void;

const SHELL_MODELS: Record<ShellId, (add: Add) => void> = {
  cockle(add) {
    add(dome(0.17), '#f3e3cf', [0, 0.02, 0], [0, 0, 0], [1, 0.7, 0.9]);
    for (let i = -2; i <= 2; i++) add(pill(0.014, 0.2), '#c4a27a', [i * 0.055, 0.12 - Math.abs(i) * 0.016, 0.02], [Math.PI / 2, 0, 0]);
  },
  scallop(add) {
    for (let i = -3; i <= 3; i++) add(pill(0.035, 0.2), i % 2 ? '#ffc2b3' : '#ff9f8a', [Math.sin(i * 0.3) * 0.13, 0.07, -Math.cos(i * 0.3) * 0.13 + 0.08], [Math.PI / 2 - 0.2, 0, i * 0.3]);
    add(block(0.18, 0.05, 0.07), '#e0745f', [0, 0.05, 0.13]);
  },
  spiralShell(add) {
    for (let i = 0; i < 5; i++) add(ball(0.12 - i * 0.02, 9), i % 2 ? '#e3ccf0' : '#c9a2e0', [-0.14 + i * 0.09, 0.1 - i * 0.008, 0]);
  },
  starfish(add) {
    add(star(0.23), '#ff7f50', [0, 0.05, 0], [-Math.PI / 2, 0, 0], [1, 1, 3]);
    for (let i = 0; i < 5; i++) add(ball(0.02, 6), '#ffd1b8', [Math.sin(i * 1.257) * 0.1, 0.1, -Math.cos(i * 1.257) * 0.1]);
  },
  sandDollar(add) {
    add(tube(0.17, 0.19, 0.05, 20), '#fff6e4', [0, 0.05, 0]);
    for (let i = 0; i < 5; i++) add(ball(0.045, 8), '#d9bd90', [Math.sin(i * 1.257) * 0.08, 0.075, -Math.cos(i * 1.257) * 0.08], [0, -i * 1.257, 0], [0.5, 0.2, 1]);
  },
  conch(add) {
    add(ball(0.15, 12), '#ffd9b8', [0, 0.13, 0], [0, 0, 0], [1.2, 0.9, 1]);
    add(cone(0.12, 0.24, 10), '#ffd9b8', [-0.2, 0.13, 0], [0, 0, Math.PI / 2]);
    add(ball(0.1, 10), '#ff8fab', [0.05, 0.12, 0.09], [0, 0, 0.2], [1.4, 0.7, 0.7]);
    for (let i = 0; i < 4; i++) add(cone(0.035, 0.08, 6), '#e8b48c', [-0.1 + i * 0.08, 0.27 - Math.abs(i - 1.5) * 0.015, 0]);
  },
};

/** Where the crown of a leaning palm is, measured from its foot. */
export function palmTop(lean: number): [number, number] {
  let [x, y] = [0, 0];
  for (let i = 0; i < 7; i++) {
    x += Math.sin(lean * i * 0.07) * 0.44;
    y += Math.cos(lean * i * 0.07) * 0.44;
  }
  return [x, y];
}

export function palm(lean: number, nuts = true): THREE.BufferGeometry {
  const s = new Shaper<'p'>();
  let [x, y] = [0, 0];
  for (let i = 0; i < 7; i++) {
    const tilt = lean * i * 0.07;
    s.add('p', tube(0.15 - i * 0.008, 0.19 - i * 0.008, 0.5, 9), i % 2 ? '#a8794b' : '#b98a59', { at: [x, y + 0.22, 0], turn: [0, 0, -tilt] });
    x += Math.sin(tilt) * 0.44;
    y += Math.cos(tilt) * 0.44;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [sin, cos] = [Math.sin(a), Math.cos(a)];
    const green = i % 2 ? '#4f9a40' : '#66b552';
    s.add('p', ball(0.5, 9), green, { at: [x + sin * 0.55, y + 0.16, cos * 0.55], turn: [0.12, a, 0], size: [0.42, 0.1, 1.2] });
    s.add('p', ball(0.42, 9), green, { at: [x + sin * 1.2, y - 0.1, cos * 1.2], turn: [0.75, a, 0], size: [0.36, 0.1, 1.1] });
  }
  if (nuts) for (let i = 0; i < 3; i++) s.add('p', ball(0.13, 9), '#7d4f2b', { at: [x + Math.sin(i * 2.1) * 0.18, y - 0.1, Math.cos(i * 2.1) * 0.18] });
  return s.geometry('p');
}

/** The arch both gates share: posts, a beam with shells, and a life ring. */
export function beachArch(add: Add): void {
  for (const x of [-1.25, 1.25]) {
    add(tube(0.1, 0.13, 2.3, 10), WOOD, [x, 1.15, 0]);
    add(ball(0.17, 10), '#4cc9f0', [x, 2.38, 0]);
  }
  add(block(2.9, 0.26, 0.16), WOOD, [0, 2.1, 0]);
  add(ring(0.27, 0.09), '#ffffff', [0, 2.1, 0.14]);
  for (let i = 0; i < 4; i++) add(ring(0.27, 0.095, 0.7), '#e4572e', [0, 2.1, 0.142], [0, 0, i * (Math.PI / 2)]);
  for (const [x, color] of [[-0.85, '#ff9f8a'], [0.85, '#ffd93d']] as const) add(star(0.17), color, [x, 2.1, 0.09]);
}

/** A little sailing boat; its bow points away from the camera. */
export function sailingBoat(): THREE.Mesh {
  const s = new Shaper<'b'>();
  const add: Add = (shape, color, at, turn, size) => void s.add('b', shape, color, { at, turn, size });
  add(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#c96f4a', [0, 0.35, 0], [0, 0, 0], [0.72, 0.6, 1.6]);
  add(new THREE.CircleGeometry(0.96, 24).rotateX(-Math.PI / 2), '#e5bd86', [0, 0.27, 0], [0, 0, 0], [0.7, 1, 1.56]);
  add(new THREE.TorusGeometry(1, 0.06, 7, 28).rotateX(Math.PI / 2), '#fff3dc', [0, 0.36, 0], [0, 0, 0], [0.72, 1, 1.6]);
  for (const z of [-0.5, 0.65]) add(block(1.2, 0.07, 0.3), WOOD, [0, 0.38, z]);
  add(tube(0.045, 0.06, 2.5, 8), DARK_WOOD, [0, 1.5, 0]);
  const sail = (w: number, h: number) => new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(0, h)]));
  add(sail(1.05, 1.85), '#ffffff', [0.05, 0.75, 0], [0, -0.35, 0]);
  add(sail(-0.8, 1.5), '#e4572e', [-0.05, 0.75, 0], [0, 0.35, 0]);
  add(block(0.3, 0.16, 0.02), '#ffc93c', [0.16, 2.68, 0]);
  return s.mesh('b');
}

/** Everything that stays where it is. */
function scenery(): THREE.Mesh {
  const s = new Shaper<'b'>();
  const add: Add = (shape, color, at, turn, size) => void s.add('b', shape, color, { at, turn, size });
  const flat = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  add(flat(150, 50), SAND_COLOR, [MIDDLE, 0, SAND.z0 + 25]);
  // The sand slopes away under the sea.
  add(flat(150, 3.5), '#e6cf9a', [MIDDLE, -0.3, SAND.z0 - 1.72], [-0.174, 0, 0]);
  for (let i = 0; i < 60; i++) {
    const a = i * 2.399;
    const r = Math.sqrt(i / 60) * 20;
    const z = 4 + Math.cos(a) * r * 0.45;
    if (z > SAND.z0 + 0.6) add(new THREE.CircleGeometry(0.3 + (i % 4) * 0.16, 9), i % 2 ? '#ecd59f' : '#f9eac4', [MIDDLE + Math.sin(a) * r, 0.006, z], [-Math.PI / 2, 0, 0]);
  }
  const { x0, x1, z0, z1 } = JETTY;
  const x = (x0 + x1) / 2;
  const planks = Math.round((z1 - z0) / 0.4);
  for (let i = 0; i < planks; i++) add(block(x1 - x0, 0.08, 0.35), i % 2 ? WOOD : '#dba768', [x, -0.02, z0 + 0.2 + i * 0.4]);
  for (let z = z0 + 0.15; z < SHORE; z += 2.2)
    for (const side of [x0 - 0.02, x1 + 0.02]) {
      add(tube(0.09, 0.1, 1.5, 8), DARK_WOOD, [side, -0.3, z]);
      add(ball(0.11, 8), '#fff3dc', [side, 0.46, z]);
    }
  for (const { x: rx, z: rz, r } of ROCKS) {
    add(ball(r, 9), '#9aa5b1', [rx, r * 0.25, rz], [0.3, 0.5, 0], [1, 0.75, 0.95]);
    add(ball(r * 0.6, 8), '#b4bec9', [rx + r * 0.5, r * 0.25, rz + r * 0.45], [0, 1, 0], [1, 0.8, 1]);
  }
  // Dunes with grass close the beach on three sides.
  const dune = (dx: number, dz: number, i: number) => {
    const r = 1.1 + (i % 3) * 0.25;
    add(ball(r, 10), i % 2 ? '#ecd59f' : '#f3e0b0', [dx, 0, dz], [0, 0, 0], [1.2, 0.55, 1]);
    for (let j = 0; j < 4; j++) add(cone(0.05, 0.6, 5), '#7fb85c', [dx + (j - 1.5) * 0.17, r * 0.55 + 0.22, dz], [0, 0, (1.5 - j) * 0.22]);
  };
  for (let i = 0; i <= 18; i++) {
    const at = SAND.x0 - 1 + (i / 18) * (SAND.x1 - SAND.x0 + 2);
    if (Math.abs(at - BEACH_GATE.x) > 2.1) dune(at, SAND.z1 + 1.1, i);
  }
  for (let i = 0; i < 10; i++) for (const side of [SAND.x0 - 1.2, SAND.x1 + 1.2]) dune(side, SAND.z0 + 0.8 + i * 1.4, i);
  const arch: Add = (shape, color, [ax, ay, az], turn, size) => add(shape, color, [BEACH_GATE.x + ax, ay, BEACH_GATE.z + 0.5 + az], turn, size);
  beachArch(arch);
  // A parasol with a towel, and a far island.
  add(tube(0.04, 0.04, 2, 8), '#fff3dc', [-90.5, 1, SAND.z1 + 0.6]);
  for (let i = 0; i < 8; i++) add(new THREE.ConeGeometry(1.1, 0.45, 3, 1, false, (i * Math.PI) / 4, Math.PI / 4), i % 2 ? '#ffffff' : '#e4572e', [-90.5, 2.05, SAND.z1 + 0.6]);
  add(ball(5, 14), '#86c863', [-112, -0.6, -40], [0, 0, 0], [1.6, 0.6, 1]);
  add(ball(3, 12), '#6bbb5b', [-107, -0.4, -41], [0, 0, 0], [1.3, 0.7, 1]);
  const mesh = s.mesh('b');
  mesh.receiveShadow = true;
  return mesh;
}

/** Strips with wavy edges: foam along the sand, and glitter further out. */
function waves(strips: { z: number; width: number; from: number; to: number }[]): THREE.BufferGeometry {
  const s = new Shaper<'w'>();
  strips.forEach(({ z, width, from, to }, n) => {
    const strip = new THREE.PlaneGeometry(to - from, width, Math.ceil((to - from) * 2), 1).rotateX(-Math.PI / 2).translate((from + to) / 2, 0, z);
    const at = strip.getAttribute('position');
    for (let i = 0; i < at.count; i++) at.setZ(i, at.getZ(i) + Math.sin(at.getX(i) * 0.9 + n) * 0.16 + Math.sin(at.getX(i) * 2.3 + n * 2) * 0.07);
    s.add('w', strip, '#ffffff');
  });
  return s.geometry('w');
}

/** The beach. Only drawn for the half that is there. */
export class BeachView {
  readonly group = new THREE.Group();
  readonly occluders: Occluder[] = [];
  private readonly shells = new Map<ShellId, THREE.InstancedMesh>();
  private readonly foam: THREE.Mesh;
  private readonly glitter: THREE.Mesh;
  private readonly boat = sailingBoat();
  private readonly at = new THREE.Object3D();

  constructor() {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(240, 110).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3fb6e0', roughness: 0.35, transparent: true, opacity: 0.86 }));
    sea.position.set(MIDDLE, SEA_LEVEL, SAND.z0 - 0.4 - 55);
    sea.receiveShadow = true;
    const white = (opacity: number) => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    this.foam = new THREE.Mesh(waves([{ z: SHORE - 0.25, width: 0.4, from: -150, to: -50 }]), white(0.75));
    const strips = Array.from({ length: 26 }, (_, i) => {
      const from = MIDDLE - 26 + ((i * 17.3) % 48);
      return { z: SHORE - 2.5 - i * 1.1, width: 0.09, from, to: from + 2 + (i % 3) };
    });
    this.glitter = new THREE.Mesh(waves(strips), white(0.4));
    this.group.add(scenery(), sea, this.foam, this.glitter, this.boat);
    PALMS.forEach(({ x, z }, i) => {
      const mesh = new THREE.Mesh(palm(i % 2 ? -1 : 1), paint);
      mesh.position.set(x, 0, z);
      mesh.castShadow = true;
      this.group.add(mesh);
      this.occluders.push({ mesh, x, z, halfWidth: 1.4, front: z + 0.6, height: 3.4 });
    });
    for (const id of SHELL_IDS) {
      const s = new Shaper<'s'>();
      SHELL_MODELS[id]((shape, color, at, turn, size) => s.add('s', shape, color, { at, turn, size }));
      const mesh = instanced(s.geometry('s'), paint, MAX_SHELLS);
      this.shells.set(id, mesh);
      this.group.add(mesh);
    }
  }

  update(world: World, time: number): void {
    this.foam.position.set(0, SEA_LEVEL + 0.09, Math.sin(time * 0.9) * 0.22);
    this.glitter.position.set(Math.sin(time * 0.35) * 0.8, SEA_LEVEL + 0.02, 0);
    this.boat.visible = world.ideas.includes('boat');
    this.boat.position.set(BEACH_BOAT.x, SEA_LEVEL + Math.sin(time * 1.3) * 0.04, BEACH_BOAT.z);
    this.boat.rotation.z = Math.sin(time * 0.9) * 0.04;
    for (const mesh of this.shells.values()) mesh.count = 0;
    world.shells.forEach(({ id, golden, x, z }, i) => {
      const mesh = this.shells.get(id)!;
      this.at.position.set(x, 0.02 + Math.abs(Math.sin(time * 1.8 + i)) * 0.05, z);
      this.at.rotation.set(0, Math.sin(time * 0.7 + i) * 0.5, 0);
      this.at.scale.setScalar(1.35);
      this.at.updateMatrix();
      mesh.setColorAt(mesh.count, golden ? GOLD : WHITE);
      mesh.setMatrixAt(mesh.count++, this.at.matrix);
    });
    for (const mesh of this.shells.values()) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
