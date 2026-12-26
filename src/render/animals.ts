import * as THREE from 'three';
import { ANIMAL_KINDS, MAX_ANIMALS, MAX_FENCES, MAX_GOODS, RAINBOW } from '../data/animals';
import { PAINTS } from '../data/farms';
import { farmOf, fencePaint, isRainbow } from '../sim/farms';
import { canFence, cellAhead, fenceAt } from '../sim/fences';
import type { GameEvent } from '../sim/step';
import { findTarget } from '../sim/targeting';
import { inLagoon } from '../sim/island';
import { ownColor } from '../sim/packs';
import { regionOf } from '../sim/regions';
import { inSpring } from '../sim/snow';
import type { Animal, AnimalKind, GoodId, World } from '../sim/types';
import { instanced } from './crops';
import { ball, block, cone, paint, pill, ring, Shaper, tube } from './shaper';

/** Tints over the painted model; the first leaves it as it is. */
const TINTS: Record<AnimalKind, string[]> = {
  chicken: ['#ffffff', '#ffd79a', '#d99a6c'],
  bunny: ['#ffffff', '#e3c4a4', '#b9b3c4'],
  capybara: ['#ffffff', '#ffe0b8', '#dcb7a0'],
  penguin: ['#ffffff', '#c9e2ff', '#ffe2d0'],
  fox: ['#ffffff', '#ffd9b0', '#c9d3e6'],
  parrot: ['#ffffff', '#ffe28a', '#b9e6ff'],
  turtle: ['#ffffff', '#ffe0b0', '#c4dcff'],
};
const FOLLOW = 14;
const JUMP_DISTANCE = 3;
const HAPPY_SECONDS = 1.1;

const eyes = (s: Shaper<'a'>, x: number, y: number, z: number, r: number) => {
  for (const side of [-1, 1]) s.add('a', ball(r, 8), '#2f2622', { at: [side * x, y, z] });
};

/** All animals look towards +z and stand on the ground. */
const MODELS: Record<AnimalKind, () => THREE.BufferGeometry> = {
  chicken() {
    const s = new Shaper<'a'>();
    s.add('a', ball(0.25), '#ffffff', { at: [0, 0.36, 0], size: [0.92, 0.95, 1.12] });
    s.add('a', ball(0.155), '#ffffff', { at: [0, 0.66, 0.17] });
    s.add('a', tube(0.12, 0.2, 0.25), '#ffffff', { at: [0, 0.53, 0.12], turn: [0.25, 0, 0] });
    for (const i of [-1, 0, 1]) s.add('a', ball(0.05, 8), '#e4572e', { at: [0, 0.82 - Math.abs(i) * 0.02, 0.17 + i * 0.065] });
    s.add('a', cone(0.05, 0.12, 8), '#f58220', { at: [0, 0.65, 0.36], turn: [Math.PI / 2, 0, 0] });
    s.add('a', ball(0.04, 8), '#e4572e', { at: [0, 0.57, 0.32], size: [0.8, 1.3, 0.8] });
    eyes(s, 0.085, 0.69, 0.29, 0.026);
    for (const side of [-1, 1]) {
      s.add('a', ball(0.16, 10), '#f1e4d3', { at: [side * 0.22, 0.38, -0.02], size: [0.35, 0.7, 1.1] });
      s.add('a', tube(0.022, 0.022, 0.18, 6), '#f58220', { at: [side * 0.09, 0.09, 0] });
      s.add('a', block(0.1, 0.025, 0.14), '#f58220', { at: [side * 0.09, 0.013, 0.03] });
      s.add('a', ball(0.1, 8), '#f1e4d3', { at: [side * 0.06, 0.52, -0.3], size: [0.5, 1.3, 0.8] });
    }
    s.add('a', ball(0.1, 8), '#ffffff', { at: [0, 0.57, -0.3], size: [0.5, 1.4, 0.8] });
    return s.geometry('a');
  },
  bunny() {
    const s = new Shaper<'a'>();
    s.add('a', ball(0.25), '#f4ece4', { at: [0, 0.27, -0.05], size: [0.95, 0.95, 1.2] });
    s.add('a', ball(0.2), '#f4ece4', { at: [0, 0.52, 0.2] });
    for (const side of [-1, 1]) {
      s.add('a', pill(0.055, 0.26), '#f4ece4', { at: [side * 0.09, 0.83, 0.13], turn: [-0.15, 0, -side * 0.18] });
      s.add('a', pill(0.03, 0.2), '#ffb3c6', { at: [side * 0.092, 0.83, 0.17], turn: [-0.15, 0, -side * 0.18] });
      s.add('a', ball(0.075, 8), '#ffffff', { at: [side * 0.12, 0.07, 0.18], size: [0.8, 0.8, 1.5] });
      s.add('a', ball(0.12, 10), '#f4ece4', { at: [side * 0.17, 0.15, -0.12], size: [0.7, 1, 1.4] });
      s.add('a', ball(0.045, 8), '#ffc9d6', { at: [side * 0.13, 0.47, 0.34], size: [1, 0.7, 0.5] });
    }
    s.add('a', ball(0.11, 10), '#ffffff', { at: [0, 0.3, -0.37] });
    s.add('a', ball(0.03, 8), '#ff8fab', { at: [0, 0.5, 0.4] });
    eyes(s, 0.09, 0.56, 0.365, 0.03);
    return s.geometry('a');
  },
  capybara() {
    const s = new Shaper<'a'>();
    s.add('a', pill(0.34, 0.5), '#b07a4a', { at: [0, 0.52, -0.12], turn: [Math.PI / 2, 0, 0] });
    s.add('a', pill(0.2, 0.22), '#b07a4a', { at: [0, 0.82, 0.52], turn: [Math.PI / 2, 0, 0], size: [1.1, 1, 1.05] });
    s.add('a', ball(0.17), '#94633a', { at: [0, 0.78, 0.76], size: [1, 0.95, 0.7] });
    for (const side of [-1, 1]) {
      s.add('a', ball(0.065, 8), '#7d4f2b', { at: [side * 0.16, 1.01, 0.36], size: [0.9, 1, 0.6] });
      s.add('a', ball(0.022, 6), '#3a2a1e', { at: [side * 0.06, 0.84, 0.875] });
      for (const z of [-0.38, 0.2]) s.add('a', tube(0.09, 0.08, 0.28, 10), '#94633a', { at: [side * 0.19, 0.14, z] });
    }
    s.add('a', ring(0.05, 0.01, Math.PI), '#3a2a1e', { at: [0, 0.76, 0.875], turn: [0, 0, Math.PI] });
    eyes(s, 0.17, 0.91, 0.58, 0.035);
    // Capybaras are so calm that an orange stays on their head.
    s.add('a', ball(0.1, 12), '#f58220', { at: [0, 1.1, 0.47] });
    s.add('a', ball(0.045, 6), '#5aa845', { at: [0.03, 1.2, 0.47], size: [1.4, 0.4, 0.8] });
    return s.geometry('a');
  },
  penguin() {
    const s = new Shaper<'a'>();
    s.add('a', ball(0.27), '#34425a', { at: [0, 0.4, 0], size: [0.95, 1.3, 0.9] });
    s.add('a', ball(0.23), '#ffffff', { at: [0, 0.36, 0.075], size: [0.88, 1.3, 0.85] });
    s.add('a', ball(0.19), '#34425a', { at: [0, 0.78, 0.02] });
    for (const side of [-1, 1]) {
      s.add('a', ball(0.09, 10), '#ffffff', { at: [side * 0.075, 0.79, 0.125], size: [1, 1.15, 0.8] });
      s.add('a', ball(0.16, 10), '#2a364c', { at: [side * 0.27, 0.43, 0], turn: [0, 0, side * 0.35], size: [0.3, 1.25, 0.75] });
      s.add('a', ball(0.1, 8), '#f58220', { at: [side * 0.11, 0.035, 0.1], size: [0.9, 0.4, 1.4] });
    }
    s.add('a', cone(0.05, 0.14, 8), '#f58220', { at: [0, 0.74, 0.25], turn: [Math.PI / 2, 0, 0] });
    eyes(s, 0.075, 0.81, 0.195, 0.028);
    return s.geometry('a');
  },
  fox() {
    const s = new Shaper<'a'>();
    s.add('a', pill(0.19, 0.32), '#eef4fa', { at: [0, 0.38, -0.05], turn: [Math.PI / 2, 0, 0] });
    s.add('a', ball(0.2), '#eef4fa', { at: [0, 0.6, 0.32], size: [1.05, 0.95, 0.95] });
    s.add('a', cone(0.11, 0.24, 10), '#ffffff', { at: [0, 0.55, 0.53], turn: [Math.PI / 2, 0, 0] });
    s.add('a', ball(0.035, 8), '#2f2622', { at: [0, 0.56, 0.655] });
    for (const side of [-1, 1]) {
      s.add('a', cone(0.085, 0.2, 8), '#dfe8f2', { at: [side * 0.12, 0.81, 0.28], turn: [0, 0, -side * 0.2] });
      s.add('a', cone(0.05, 0.13, 8), '#ffc4d0', { at: [side * 0.12, 0.8, 0.325], turn: [0, 0, -side * 0.2] });
      for (const z of [-0.24, 0.16]) s.add('a', tube(0.055, 0.05, 0.26, 8), '#dfe8f2', { at: [side * 0.11, 0.13, z] });
    }
    s.add('a', ball(0.17), '#ffffff', { at: [0, 0.46, -0.5], turn: [0.5, 0, 0], size: [0.85, 0.85, 1.7] });
    eyes(s, 0.085, 0.64, 0.485, 0.028);
    return s.geometry('a');
  },
  parrot() {
    const s = new Shaper<'a'>();
    s.add('a', ball(0.19), '#e8402f', { at: [0, 0.4, 0], turn: [-0.25, 0, 0], size: [0.9, 1.3, 0.95] });
    s.add('a', ball(0.165), '#e8402f', { at: [0, 0.7, 0.06] });
    s.add('a', cone(0.075, 0.17, 10), '#ffc93c', { at: [0, 0.66, 0.24], turn: [Math.PI / 2 + 0.75, 0, 0] });
    s.add('a', ball(0.07, 8), '#ffc93c', { at: [0, 0.71, 0.21] });
    for (const side of [-1, 1]) {
      s.add('a', ball(0.065, 10), '#ffffff', { at: [side * 0.105, 0.735, 0.145], size: [0.6, 1, 1] });
      s.add('a', ball(0.19, 10), '#3a7fe0', { at: [side * 0.18, 0.38, -0.05], turn: [-0.3, 0, side * 0.12], size: [0.28, 1.2, 0.75] });
      s.add('a', ball(0.12, 8), '#ffd93d', { at: [side * 0.2, 0.5, 0], turn: [-0.3, 0, side * 0.12], size: [0.28, 0.8, 0.9] });
      s.add('a', tube(0.022, 0.022, 0.14, 6), '#7d6a5a', { at: [side * 0.07, 0.08, 0.02] });
      s.add('a', block(0.08, 0.025, 0.13), '#7d6a5a', { at: [side * 0.07, 0.013, 0.05] });
    }
    for (const [x, color] of [[-0.05, '#3a7fe0'], [0, '#ffd93d'], [0.05, '#e8402f']] as const) s.add('a', block(0.05, 0.4, 0.03), color, { at: [x, 0.17, -0.27], turn: [0.7, 0, 0] });
    for (const i of [0, 1, 2]) s.add('a', pill(0.022, 0.1), '#ffd93d', { at: [0, 0.87 - i * 0.02, 0.04 - i * 0.06], turn: [-0.3 - i * 0.35, 0, 0] });
    eyes(s, 0.135, 0.74, 0.17, 0.026);
    return s.geometry('a');
  },
  turtle() {
    const s = new Shaper<'a'>();
    s.add('a', new THREE.SphereGeometry(0.36, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#3f9a5f', { at: [0, 0.15, -0.04], size: [1, 0.85, 1.15] });
    s.add('a', ring(0.35, 0.045), '#e0c98a', { at: [0, 0.16, -0.04], turn: [Math.PI / 2, 0, 0], size: [1, 1.15, 1] });
    s.add('a', tube(0.12, 0.15, 0.03, 6), '#7bcf93', { at: [0, 0.45, -0.04] });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + 0.52;
      s.add('a', tube(0.075, 0.09, 0.03, 6), '#6fc487', { at: [Math.sin(a) * 0.235, 0.355, -0.04 + Math.cos(a) * 0.27], turn: [Math.cos(a) * 0.75, 0, -Math.sin(a) * 0.75] });
    }
    s.add('a', ball(0.14), '#a4dc8f', { at: [0, 0.27, 0.47], size: [1, 0.95, 1.1] });
    s.add('a', ring(0.045, 0.01, Math.PI), '#3a5a34', { at: [0, 0.25, 0.612], turn: [0, 0, Math.PI] });
    for (const side of [-1, 1]) {
      for (const z of [-0.3, 0.22]) s.add('a', ball(0.11, 8), '#8fcf7a', { at: [side * 0.28, 0.08, z], turn: [0, side * 0.6, 0], size: [1.2, 0.7, 0.9] });
      s.add('a', ball(0.03, 6), '#ffb3a1', { at: [side * 0.09, 0.23, 0.58], size: [1, 0.7, 0.5] });
    }
    s.add('a', cone(0.05, 0.14, 6), '#8fcf7a', { at: [0, 0.12, -0.5], turn: [-Math.PI / 2, 0, 0] });
    eyes(s, 0.07, 0.32, 0.585, 0.028);
    return s.geometry('a');
  },
};

/** Whatever else an animal brings is wrapped up. */
const parcel = () =>
  new Shaper<'g'>()
    .add('g', block(0.3, 0.22, 0.24), '#8fdcf5', { at: [0, 0.14, 0] })
    .add('g', block(0.31, 0.23, 0.06), '#ff6b8b', { at: [0, 0.14, 0] })
    .add('g', ball(0.06, 8), '#ff6b8b', { at: [-0.06, 0.29, 0], size: [1.3, 0.7, 0.8] })
    .add('g', ball(0.06, 8), '#ff6b8b', { at: [0.06, 0.29, 0], size: [1.3, 0.7, 0.8] })
    .geometry('g');
/** Those in the snow are drawn like the others, with numbers that no tame animal has. */
const WILD_NUMBERS = { penguin: -1, fox: -2, parrot: -3, turtle: -4 };

const GOOD_MODELS: Record<GoodId, () => THREE.BufferGeometry> = {
  egg: () => new Shaper<'g'>().add('g', ball(0.13, 12), '#fff6e4', { at: [0, 0.16, 0], size: [1, 1.3, 1] }).geometry('g'),
  wool() {
    const s = new Shaper<'g'>().add('g', ball(0.15, 10), '#ffffff', { at: [0, 0.16, 0] });
    for (let i = 0; i < 6; i++) s.add('g', ball(0.1, 8), '#f3ecff', { at: [Math.sin(i * 1.05) * 0.14, 0.15 + (i % 2) * 0.07, Math.cos(i * 1.05) * 0.14] });
    return s.geometry('g');
  },
};
const WHITE = new THREE.Color('#ffffff');
const GOLD = new THREE.Color('#ffc21a');

interface Shown {
  x: number;
  z: number;
  y: number;
  facing: number;
  happy: number;
}

/** Animals, their gifts, and fences. */
export class AnimalView {
  readonly group = new THREE.Group();
  private readonly animals = new Map<AnimalKind, THREE.InstancedMesh>();
  private readonly goods = new Map<GoodId, THREE.InstancedMesh>();
  private readonly parcels = instanced(parcel(), paint, MAX_GOODS);
  private readonly posts: THREE.InstancedMesh;
  private readonly rails: THREE.InstancedMesh;
  /** On their own farm children paint the whole fence. */
  private readonly paintedPosts: THREE.InstancedMesh;
  private readonly paintedRails: THREE.InstancedMesh;
  /** On top of every post, in the colour of whoever put it there. */
  private readonly caps = instanced(new Shaper<'c'>().add('c', ball(0.1, 10), '#ffffff', { at: [0, 0.72, 0] }).geometry('c'), paint, MAX_FENCES);
  /** Where the next piece would go. */
  private readonly ghosts: THREE.InstancedMesh;
  private readonly shown = new Map<number, Shown>();
  private readonly at = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private fences: World['fences'] | null = null;
  private fenceCount = -1;
  private fenceColors = '';

  constructor() {
    for (const kind of ANIMAL_KINDS) this.animals.set(kind, instanced(MODELS[kind](), paint, MAX_ANIMALS + 1));
    for (const id of ['egg', 'wool'] as const) this.goods.set(id, instanced(GOOD_MODELS[id](), paint, MAX_GOODS));
    const post = () => new Shaper<'p'>().add('p', block(0.15, 0.62, 0.15), '#dba768', { at: [0, 0.31, 0] }).add('p', cone(0.11, 0.13, 4), '#c98a4b', { at: [0, 0.68, 0], turn: [0, Math.PI / 4, 0] });
    this.posts = instanced(post().geometry('p'), paint, MAX_FENCES);
    const rail = new Shaper<'r'>();
    for (const y of [0.24, 0.48]) rail.add('r', block(1, 0.09, 0.06), '#c98a4b', { at: [0, y, 0] });
    this.rails = instanced(rail.geometry('r'), paint, MAX_FENCES * 4);
    const plainPost = new Shaper<'p'>().add('p', block(0.15, 0.62, 0.15), '#ffffff', { at: [0, 0.31, 0] }).add('p', cone(0.11, 0.13, 4), '#f0f0f0', { at: [0, 0.68, 0], turn: [0, Math.PI / 4, 0] });
    this.paintedPosts = instanced(plainPost.geometry('p'), paint, MAX_FENCES);
    const plainRail = new Shaper<'r'>();
    for (const y of [0.24, 0.48]) plainRail.add('r', block(1, 0.09, 0.06), '#ffffff', { at: [0, y, 0] });
    this.paintedRails = instanced(plainRail.geometry('r'), paint, MAX_FENCES * 4);
    const ghost = post();
    for (const y of [0.24, 0.48]) ghost.add('p', block(0.7, 0.09, 0.06), '#c98a4b', { at: [0, y, 0] });
    this.ghosts = instanced(ghost.geometry('p'), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false }), 2);
    this.ghosts.castShadow = false;
    this.group.add(...this.animals.values(), ...this.goods.values(), this.parcels, this.posts, this.rails, this.paintedPosts, this.paintedRails, this.caps, this.ghosts);
  }

  onEvent(event: GameEvent): void {
    const { type } = event;
    const id = type === 'wildFed' || type === 'wildPetted' ? WILD_NUMBERS[event.kind] : type === 'petted' || type === 'fed' || type === 'animalComes' || type === 'bathed' ? event.animal : null;
    const animal = id === null ? undefined : this.shown.get(id);
    if (animal) animal.happy = HAPPY_SECONDS;
  }

  private put(mesh: THREE.InstancedMesh, x: number, y: number, z: number, turn: [number, number, number], size: [number, number, number] = [1, 1, 1]): void {
    this.at.position.set(x, y, z);
    this.at.rotation.set(...turn, 'YXZ');
    this.at.scale.set(...size);
    this.at.updateMatrix();
    mesh.setMatrixAt(mesh.count++, this.at.matrix);
  }

  private finish(meshes: Iterable<THREE.InstancedMesh>): void {
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  update(world: World, time: number, seconds: number): void {
    this.updateAnimals(world, time, seconds);
    const piles = [...this.goods.values(), this.parcels];
    for (const mesh of piles) mesh.count = 0;
    world.goods.forEach((good, i) => {
      const mesh = this.goods.get(good.id as GoodId) ?? this.parcels;
      mesh.setColorAt(mesh.count, good.golden ? GOLD : WHITE);
      this.put(mesh, good.x, Math.abs(Math.sin(time * 2.5 + i)) * 0.07, good.z, [0, time * 0.8 + i, 0]);
    });
    this.finish(piles);
    this.updateFences(world);
    this.ghosts.count = 0;
    for (const player of world.players) {
      const target = player.held === 'fence' && !player.inBed ? findTarget(world, player.slot) : null;
      if (target?.kind !== 'fence' || target.action !== 'place') continue;
      const { gx, gz } = cellAhead(player);
      if (canFence(world, gx, gz)) this.put(this.ghosts, gx, Math.sin(time * 4) * 0.03, gz, [0, this.ghostTurn(world, gx, gz), 0]);
    }
    this.finish([this.ghosts]);
  }

  private ghostTurn(world: World, gx: number, gz: number): number {
    return fenceAt(world, gx, gz - 1) || fenceAt(world, gx, gz + 1) ? Math.PI / 2 : 0;
  }

  private updateAnimals(world: World, time: number, seconds: number): void {
    for (const mesh of this.animals.values()) mesh.count = 0;
    const all: Pick<Animal, 'id' | 'kind' | 'color' | 'x' | 'z' | 'facing'>[] = [...world.animals, ...world.wild.map((a) => ({ ...a, id: WILD_NUMBERS[a.kind], color: 0 }))];
    for (const id of this.shown.keys()) if (!all.some((a) => a.id === id)) this.shown.delete(id);
    for (const a of all) {
      let s = this.shown.get(a.id);
      if (!s || Math.hypot(a.x - s.x, a.z - s.z) > JUMP_DISTANCE) {
        s = { x: a.x, z: a.z, y: 0, facing: a.facing, happy: s?.happy ?? 0 };
        this.shown.set(a.id, s);
      }
      const gap = Math.hypot(a.x - s.x, a.z - s.z);
      const share = 1 - Math.exp(-FOLLOW * seconds);
      s.x += (a.x - s.x) * share;
      s.z += (a.z - s.z) * share;
      const turn = a.facing - s.facing;
      s.facing += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-8 * seconds));
      const overFence = fenceAt(world, Math.round(s.x), Math.round(s.z)) ? 0.75 : 0;
      s.y += (overFence - s.y) * (1 - Math.exp(-12 * seconds));
      s.happy = Math.max(0, s.happy - seconds);
      const mesh = this.animals.get(a.kind)!;
      mesh.setColorAt(mesh.count, a.color === RAINBOW ? this.tint.setHSL((time * 0.12 + a.id * 0.21) % 1, 0.95, 0.7) : this.tint.set(TINTS[a.kind][a.color] ?? '#ffffff'));
      const own = time + a.id * 1.7;
      let [lift, nod, sway] = [0, 0, 0];
      if (gap > 0.012) {
        lift = Math.abs(Math.sin(own * (a.kind === 'bunny' ? 8 : 11))) * { chicken: 0.04, bunny: 0.24, capybara: 0.03, penguin: 0.03, fox: 0.08, parrot: 0.22, turtle: 0.01 }[a.kind];
        sway = a.kind === 'bunny' ? 0 : Math.sin(own * 11) * ({ chicken: 0.14, penguin: 0.2, capybara: 0.04, fox: 0.03, parrot: 0.1, turtle: 0.05 }[a.kind]);
      } else if (a.kind === 'chicken') nod = Math.max(0, Math.sin(own * 0.9) - 0.75) * (2 + Math.sin(own * 14));
      else if (a.kind === 'bunny') nod = Math.sin(own * 1.3) * 0.05;
      if (s.happy > 0) lift += Math.abs(Math.sin((s.happy / HAPPY_SECONDS) * Math.PI * 2)) * (a.kind === 'capybara' ? 0.15 : 0.35);
      if (inSpring(s.x, s.z)) lift -= a.kind === 'capybara' ? 0.3 : 0.18;
      if (inLagoon(s.x, s.z)) lift -= 0.2;
      // Under water everybody swims.
      if (regionOf(s.x) === 'reef') lift += 0.35 + Math.sin(own * 1.6) * 0.1;
      const breathe = 1 + Math.sin(own * 2.2) * 0.015;
      this.put(mesh, s.x, s.y + lift, s.z, [nod, s.facing, sway], [1, breathe, 1]);
    }
    this.finish(this.animals.values());
  }

  /** Fences seldom change, so they are only laid out again when they do. */
  private updateFences(world: World): void {
    const colors = world.avatars.map((a) => a.id + a.color).join() + world.farms.map((f) => f.paint.fence).join();
    if (world.fences === this.fences && world.fences.length === this.fenceCount && colors === this.fenceColors) return;
    this.fenceColors = colors;
    this.fences = world.fences;
    this.fenceCount = world.fences.length;
    this.posts.count = 0;
    this.rails.count = 0;
    this.caps.count = 0;
    this.paintedPosts.count = 0;
    this.paintedRails.count = 0;
    const has = new Set(world.fences.map((f) => `${f.gx},${f.gz}`));
    const at = (gx: number, gz: number) => has.has(`${gx},${gz}`);
    for (const { gx, gz, by } of world.fences) {
      const own = by !== undefined && farmOf(world, gx)?.owner === by;
      if (own) {
        const chosen = fencePaint(world, { gx, by });
        if (isRainbow(chosen)) this.tint.setHSL((((gx + gz) * 0.13) % 1 + 1) % 1, 0.85, 0.62);
        else this.tint.set(typeof chosen === 'number' ? PAINTS[chosen]! : chosen!);
      }
      const painting = this.tint.clone();
      const [posts, rails] = own ? [this.paintedPosts, this.paintedRails] : [this.posts, this.rails];
      const addRail = (...[x, y, z, turn, size]: [number, number, number, [number, number, number], [number, number, number]?]) => {
        if (own) rails.setColorAt(rails.count, painting);
        this.put(rails, x, y, z, turn, size);
      };
      if (own) posts.setColorAt(posts.count, painting);
      this.put(posts, gx, 0, gz, [0, 0, 0]);
      const color = ownColor(world, by);
      if (color) {
        this.caps.setColorAt(this.caps.count, this.tint.set(color));
        this.put(this.caps, gx, 0, gz, [0, 0, 0]);
      }
      if (at(gx + 1, gz)) addRail(gx + 0.5, 0, gz, [0, 0, 0]);
      if (at(gx, gz + 1)) addRail(gx, 0, gz + 0.5, [0, Math.PI / 2, 0]);
      // Animals cannot slip through a diagonal, so it is joined as well.
      for (const side of [-1, 1])
        if (at(gx + side, gz + 1) && !at(gx + side, gz) && !at(gx, gz + 1))
          addRail(gx + side / 2, 0, gz + 0.5, [0, (-side * Math.PI) / 4, 0], [Math.SQRT2, 1, 1]);
      if (![[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([x, z]) => at(gx + x!, gz + z!))) addRail(gx, 0, gz, [0, 0, 0], [0.7, 1, 1]);
    }
    this.finish([this.posts, this.rails, this.paintedPosts, this.paintedRails, this.caps]);
  }
}
