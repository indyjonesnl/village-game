import * as THREE from 'three';
import { FLOWERS, MAX_FLOWERS } from '../data/flowers';
import { forestOpen } from '../sim/forest';
import { findTarget } from '../sim/targeting';
import { HOUR } from '../sim/time';
import type { FlowerId, World } from '../sim/types';
import { instanced } from './crops';
import { ball, paint, pill, Shaper, tube } from './shaper';

const STALK = 0.42;
const PETALS = 6;
const RAINBOW = ['#e63946', '#ff8c2e', '#ffd02e', '#38b36b', '#3f8efc', '#9b5de5'];
const WINGS = ['#ffb347', '#8fd3ff', '#ff9ecb', '#fff3b0'];
const MAX_BUTTERFLIES = 8;
/** One butterfly for so many flowers. */
const FLOWERS_EACH = 3;

/** The head of a flower, leaning towards the camera so its colour can be seen from above. */
function head(colors: string[]): THREE.BufferGeometry {
  const s = new Shaper<'f'>();
  for (let i = 0; i < PETALS; i++) {
    const a = (i / PETALS) * Math.PI * 2;
    s.add('f', ball(0.115, 8), colors[i % colors.length]!, { at: [Math.sin(a) * 0.135, Math.cos(a) * 0.135, 0], turn: [0, 0, -a], size: [0.85, 1.1, 0.4] });
  }
  return s.geometry('f').rotateX(-0.75).translate(0, STALK, 0.02);
}

/** The flowers on the grass, and the butterflies they bring. */
export class FlowerView {
  readonly group = new THREE.Group();
  private readonly stalks: THREE.InstancedMesh;
  private readonly blooms: THREE.InstancedMesh;
  private readonly rainbows: THREE.InstancedMesh;
  private readonly buds: THREE.InstancedMesh;
  private readonly ghosts: THREE.InstancedMesh;
  private readonly butterflies: THREE.InstancedMesh;
  private readonly colors = new Map(Object.entries(FLOWERS).map(([kind, { color }]) => [kind as FlowerId, new THREE.Color(color)]));
  private readonly wings = WINGS.map((color) => new THREE.Color(color));
  private readonly at = new THREE.Object3D();

  constructor() {
    const stalk = new Shaper<'s'>().add('s', tube(0.02, 0.028, STALK, 6), '#4f9a40', { at: [0, STALK / 2, 0] });
    for (const side of [-1, 1]) stalk.add('s', ball(0.12, 8), '#5fb548', { at: [side * 0.11, 0.12, 0.02], turn: [0, 0, side * 0.6], size: [1.1, 0.3, 0.55] });
    // The heart of the flower lies just above its petals.
    stalk.add('s', ball(0.075, 8), '#fff3b0', { at: [0, STALK + 0.035, 0.06], size: [1, 0.8, 1] });
    this.stalks = instanced(stalk.geometry('s'), paint, MAX_FLOWERS);
    const petals = head(['#ffffff']);
    this.blooms = instanced(petals, paint, MAX_FLOWERS);
    this.rainbows = instanced(head(RAINBOW), paint, MAX_FLOWERS);
    this.buds = instanced(new Shaper<'b'>().add('b', ball(0.085, 8), '#ffffff', { at: [0, STALK + 0.04, 0.03], size: [1, 1.3, 1] }).geometry('b'), paint, MAX_FLOWERS);
    const see = paint.clone();
    Object.assign(see, { transparent: true, opacity: 0.55, depthWrite: false });
    this.ghosts = instanced(petals, see, 2);
    const wing = new Shaper<'w'>().add('w', pill(0.016, 0.1), '#5b4636', { turn: [Math.PI / 2, 0, 0] });
    for (const side of [-1, 1]) {
      wing.add('w', ball(0.08, 8), '#ffffff', { at: [side * 0.075, 0, -0.035], size: [1, 0.12, 0.9] });
      wing.add('w', ball(0.055, 8), '#ffffff', { at: [side * 0.06, 0, 0.055], size: [1, 0.12, 0.9] });
    }
    this.butterflies = instanced(wing.geometry('w'), paint, MAX_BUTTERFLIES);
    for (const mesh of [this.buds, this.ghosts, this.butterflies]) mesh.castShadow = false;
    this.group.add(...this.all());
  }

  private all(): THREE.InstancedMesh[] {
    return [this.stalks, this.blooms, this.rainbows, this.buds, this.ghosts, this.butterflies];
  }

  get counts() {
    const { stalks, blooms, rainbows, buds, butterflies } = this;
    return { stalks: stalks.count, blooms: blooms.count, rainbows: rainbows.count, buds: buds.count, butterflies: butterflies.count };
  }

  private put(mesh: THREE.InstancedMesh, x: number, y: number, z: number, turn: number, size: [number, number, number] | number, color?: THREE.Color): void {
    this.at.position.set(x, y, z);
    this.at.rotation.set(0, turn, 0);
    if (typeof size === 'number') this.at.scale.setScalar(size);
    else this.at.scale.set(...size);
    this.at.updateMatrix();
    if (color) mesh.setColorAt(mesh.count, color);
    mesh.setMatrixAt(mesh.count++, this.at.matrix);
  }

  update(world: World, time: number): void {
    const meshes = this.all();
    for (const mesh of meshes) mesh.count = 0;
    for (const { kind, gx, gz, bloom } of world.flowers) {
      const sway = Math.sin(time * 1.4 + gx + gz * 0.7) * 0.12;
      const size = bloom ? 1.15 : 0.8;
      this.put(this.stalks, gx, 0, gz, sway, size);
      if (!bloom) this.put(this.buds, gx, 0, gz, sway, size, this.colors.get(kind)!);
      else if (kind === 'rainbowFlower') this.put(this.rainbows, gx, 0, gz, sway, size);
      else this.put(this.blooms, gx, 0, gz, sway, size, this.colors.get(kind)!);
    }
    for (const player of world.players) {
      const target = player.inBed ? null : findTarget(world, player.slot);
      if (target?.kind === 'flower' && target.action === 'plant') this.put(this.ghosts, target.gx, Math.sin(time * 4) * 0.03, target.gz, 0, 1.15, this.colors.get(player.held as FlowerId)!);
    }
    this.flutter(world, time);
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private flutter(world: World, time: number): void {
    // Once there are real insects to catch, these would only disappoint.
    if (forestOpen(world) || world.clock < 7 * HOUR || world.clock > 19 * HOUR) return;
    const open = world.flowers.filter((flower) => flower.bloom);
    const count = Math.min(MAX_BUTTERFLIES, Math.ceil(open.length / FLOWERS_EACH));
    for (let i = 0; i < count; i++) {
      const { gx, gz } = open[Math.floor((i * open.length) / count)]!;
      const a = time * (0.7 + i * 0.06) + i * 2.4;
      const flap = 0.35 + Math.abs(Math.sin(time * 9 + i)) * 0.65;
      this.put(this.butterflies, gx + Math.sin(a) * 0.7, 0.95 + Math.sin(time * 1.9 + i * 1.7) * 0.22, gz + Math.cos(a * 1.3) * 0.6, a, [flap * 1.3, 1.3, 1.3], this.wings[i % this.wings.length]!);
    }
  }
}
