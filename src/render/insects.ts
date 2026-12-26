import * as THREE from 'three';
import { INSECT_IDS, INSECTS } from '../data/finds';
import type { Region } from '../sim/regions';
import type { InsectId, World } from '../sim/types';
import { ball, cone, paint, pill, Shaper, type Triple, tube } from './shaper';

type Add = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple, size?: Triple | number) => void;
const DARK = '#3a2f2a';

function wings(add: Add, upper: string[], lower: string[], spot: string): void {
  add(pill(0.02, 0.16), DARK, [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (const [i, side] of [-1, 1].entries()) {
    add(ball(0.12, 9), upper[i % upper.length]!, [side * 0.12, 0, 0.05], [0, side * 0.5, 0], [1.1, 0.1, 0.85]);
    add(ball(0.09, 9), lower[i % lower.length]!, [side * 0.09, 0, -0.09], [0, -side * 0.5, 0], [1, 0.1, 0.95]);
    add(ball(0.035, 7), spot, [side * 0.15, 0.012, 0.06], [0, 0, 0], [1, 0.2, 1]);
    add(pill(0.006, 0.07), DARK, [side * 0.03, 0.02, 0.15], [1.2, 0, -side * 0.4]);
  }
}

/** All look towards +z. */
const MODELS: Record<InsectId, (add: Add) => void> = {
  caterpillar(add) {
    for (let i = 0; i < 5; i++) add(ball(0.062, 9), i % 2 ? '#7bc950' : '#5fa83a', [0, 0.06 + (i % 2) * 0.03, -0.18 + i * 0.075]);
    add(ball(0.078, 10), '#8fd95e', [0, 0.1, 0.2]);
    for (const side of [-1, 1]) {
      add(ball(0.017, 6), DARK, [side * 0.035, 0.125, 0.265]);
      add(pill(0.007, 0.05), DARK, [side * 0.035, 0.19, 0.2], [0, 0, -side * 0.4]);
    }
  },
  grasshopper(add) {
    add(ball(0.08, 10), '#7bc950', [0, 0.12, 0], [-0.15, 0, 0], [0.8, 0.8, 2.3]);
    add(ball(0.065, 9), '#8fd95e', [0, 0.17, 0.2]);
    for (const side of [-1, 1]) {
      add(ball(0.018, 6), DARK, [side * 0.045, 0.19, 0.23]);
      add(pill(0.018, 0.2), '#4f9a40', [side * 0.09, 0.17, -0.08], [0.9, 0, 0]);
      add(pill(0.013, 0.22), '#4f9a40', [side * 0.1, 0.13, -0.2], [-0.5, 0, 0]);
      add(pill(0.006, 0.16), '#4f9a40', [side * 0.04, 0.27, 0.23], [0.7, 0, -side * 0.3]);
    }
  },
  bumblebee(add) {
    add(ball(0.11, 11), '#ffd02e', [0, 0, 0], [0, 0, 0], [1, 0.95, 1.35]);
    for (const z of [-0.08, 0.03]) add(tube(0.105, 0.105, 0.045, 14), DARK, [0, 0, z], [Math.PI / 2, 0, 0], [1.02, 1, 0.98]);
    add(ball(0.065, 9), DARK, [0, 0.01, 0.15]);
    for (const side of [-1, 1]) add(ball(0.09, 8), '#e9f7ff', [side * 0.12, 0.09, -0.01], [0, side * 0.4, side * 0.4], [1.1, 0.12, 0.6]);
  },
  dragonfly(add) {
    add(pill(0.022, 0.36), '#2a9d8f', [0, 0, -0.14], [Math.PI / 2, 0, 0]);
    add(ball(0.05, 9), '#38b6a5', [0, 0, 0.05], [0, 0, 0], [1, 1, 1.3]);
    for (const side of [-1, 1]) {
      add(ball(0.035, 8), '#e4572e', [side * 0.03, 0.015, 0.13]);
      add(ball(0.15, 9), '#bdeafc', [side * 0.17, 0.02, 0.06], [0, side * 0.2, 0], [1.1, 0.06, 0.32]);
      add(ball(0.13, 9), '#d8f4ff', [side * 0.15, 0.02, -0.04], [0, -side * 0.25, 0], [1.1, 0.06, 0.32]);
    }
  },
  moth: (add) => wings(add, ['#d9c3a0'], ['#c2a67c'], '#8a6b48'),
  firefly(add) {
    add(ball(0.09, 10), '#fff27a', [0, 0, -0.08]);
    add(ball(0.06, 9), '#6b4226', [0, 0, 0.05], [0, 0, 0], [1, 0.9, 1.4]);
    add(ball(0.045, 8), '#e4572e', [0, 0.01, 0.14]);
    for (const side of [-1, 1]) add(ball(0.08, 8), '#e9e2ff', [side * 0.09, 0.06, 0], [0, 0, side * 0.4], [1.1, 0.12, 0.6]);
  },
  stagBeetle(add) {
    add(ball(0.12, 11), '#7a4326', [0, 0.09, -0.06], [0, 0, 0], [0.95, 0.65, 1.3]);
    add(ball(0.09, 10), '#4a2f22', [0, 0.09, 0.12], [0, 0, 0], [1.05, 0.7, 0.8]);
    for (const side of [-1, 1]) {
      add(pill(0.018, 0.1), '#4a2f22', [side * 0.07, 0.11, 0.24], [Math.PI / 2, 0, -side * 0.5]);
      add(pill(0.014, 0.07), '#4a2f22', [side * 0.065, 0.11, 0.33], [Math.PI / 2, 0, side * 0.7]);
      for (const z of [-0.14, -0.02, 0.1]) add(pill(0.013, 0.1), '#4a2f22', [side * 0.14, 0.05, z], [0, 0, side * 1]);
    }
  },
  ladybird(add) {
    add(ball(0.11, 12), '#e4572e', [0, 0.05, 0], [0, 0, 0], [1, 0.75, 1.1]);
    add(ball(0.06, 9), DARK, [0, 0.05, 0.12]);
    for (const [x, z] of [[-0.05, 0.03], [0.05, 0.03], [-0.055, -0.055], [0.055, -0.055]] as const) add(ball(0.024, 7), DARK, [x, 0.122 - Math.abs(z) * 0.15, z], [0, 0, 0], [1, 0.5, 1]);
    for (const side of [-1, 1]) add(ball(0.014, 6), '#ffffff', [side * 0.035, 0.085, 0.16]);
  },
  monarch: (add) => wings(add, ['#ff8c2e'], ['#ffa64d'], '#fff3b0'),
  peacock: (add) => wings(add, ['#9b5de5'], ['#7b45c4'], '#4cc9f0'),
  mantis(add) {
    add(pill(0.04, 0.2), '#6fbf4a', [0, 0.12, -0.06], [1.2, 0, 0]);
    add(pill(0.028, 0.14), '#7bc950', [0, 0.22, 0.09], [0.35, 0, 0]);
    add(cone(0.06, 0.08, 8), '#8fd95e', [0, 0.33, 0.13], [Math.PI, 0, 0], [1.3, 1, 0.8]);
    for (const side of [-1, 1]) {
      add(ball(0.022, 7), DARK, [side * 0.06, 0.355, 0.14]);
      add(pill(0.015, 0.11), '#4f9a40', [side * 0.06, 0.25, 0.17], [0.9, 0, 0]);
      add(pill(0.013, 0.09), '#4f9a40', [side * 0.06, 0.26, 0.24], [-0.5, 0, 0]);
      for (const z of [-0.12, 0.02]) add(pill(0.01, 0.13), '#4f9a40', [side * 0.09, 0.07, z], [0, 0, side * 0.7]);
    }
  },
  rainbowButterfly: (add) => wings(add, ['#e63946', '#ff8c2e'], ['#9b5de5', '#3f8efc'], '#ffd02e'),
};

/** How high an insect hangs in the air when it rests; the others sit on the ground. */
const HOVER: Partial<Record<InsectId, number>> = { bumblebee: 0.75, dragonfly: 0.8, moth: 0.7, firefly: 0.8, monarch: 0.75, peacock: 0.75, rainbowButterfly: 0.8 };
const SIZE = 1.7;

interface Shown {
  x: number;
  y: number;
  z: number;
  turn: number;
}

/** The insects in the forest and in the village. At most one of each kind is out at a time. */
export class InsectView {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<InsectId, THREE.Mesh>();
  private readonly shown = new Map<number, Shown>();

  constructor() {
    // Shines by itself at night.
    const glowing = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const id of INSECT_IDS) {
      const s = new Shaper<'i'>();
      MODELS[id]((shape, color, at, turn, size) => s.add('i', shape, color, { at, turn, size }));
      const mesh = new THREE.Mesh(s.geometry('i'), id === 'firefly' ? glowing : paint);
      mesh.visible = false;
      this.meshes.set(id, mesh);
      this.group.add(mesh);
    }
  }

  get drawn(): InsectId[] {
    return INSECT_IDS.filter((id) => this.meshes.get(id)!.userData.here);
  }

  /** Leaves out what lives in another place. */
  show(region: Region): void {
    for (const [id, mesh] of this.meshes) mesh.visible = mesh.userData.here === true && INSECTS[id].home === (region === 'farms' ? 'village' : region);
  }

  update(world: World, time: number, seconds: number): void {
    for (const mesh of this.meshes.values()) mesh.userData.here = false;
    const gone = new Set(this.shown.keys());
    for (const { id, kind, x, z, toX, toZ } of world.insects) {
      gone.delete(id);
      const flies = x !== toX || z !== toZ;
      const hover = HOVER[kind];
      const height = (hover ?? 0) + (flies ? 0.45 : 0) + (hover ? Math.sin(time * 2.1 + id) * 0.09 : 0);
      const at = this.shown.get(id) ?? { x, y: height, z, turn: id };
      const share = 1 - Math.exp(-12 * seconds);
      at.x += (x - at.x) * share;
      at.y += (height - at.y) * share * 0.5;
      at.z += (z - at.z) * share;
      if (flies) {
        const turn = Math.atan2(toX - x, toZ - z) - at.turn;
        at.turn += Math.atan2(Math.sin(turn), Math.cos(turn)) * share;
      }
      this.shown.set(id, at);
      const mesh = this.meshes.get(kind)!;
      // Wings beat by getting narrower and wider.
      const beat = hover || flies ? 0.55 + Math.abs(Math.sin(time * (flies ? 22 : 7) + id)) * 0.45 : 1;
      const wiggle = kind === 'caterpillar' ? 1 + Math.sin(time * 4) * 0.1 : 1;
      mesh.position.set(at.x, Math.max(0.01, at.y), at.z);
      mesh.rotation.set(hover ? 0.45 : 0, at.turn + (flies ? 0 : Math.sin(time * 0.8 + id) * 0.3), 0);
      mesh.scale.set(SIZE * beat, SIZE, SIZE * wiggle);
      mesh.userData.here = true;
    }
    for (const id of gone) this.shown.delete(id);
  }
}
