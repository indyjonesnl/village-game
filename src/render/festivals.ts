import * as THREE from 'three';
import { CROP_IDS } from '../data/crops';
import { DECO_COLORS } from '../data/decorations';
import { EGGS, ORNAMENT_PLACES, ORNAMENTS, PARCELS, STAGE } from '../data/festivals';
import { PATH_WIDTH, SPOTS } from '../data/layout';
import { SEASON_DAYS, SEASON_IDS } from '../data/seasons';
import { eggsSparkle, hasParcel } from '../sim/festivals';
import { festivalOf, seasonDay } from '../sim/seasons';
import type { SeasonId, World } from '../sim/types';
import { instanced } from './crops';
import { glowPools, type Occluder } from './props';
import { ball, block, cone, dome, jewel, paint, ring, Shaper, star, type Triple, tube } from './shaper';

const FLAG_COLORS = ['#e4572e', '#ffc93c', '#3f8efc', '#7bc950', '#ff8fd0'];
const POLE = 1.75;
const SPAN = 3;
const WOOD = '#a86f3f';
const GOLD = '#ffc93c';

/** Little flags on strings, along one side of every path. */
function bunting(): THREE.Mesh {
  const s = new Shaper<'f'>();
  const side = PATH_WIDTH / 2 - 0.08;
  let n = 0;
  SPOTS.forEach((from, i) => {
    for (const to of from.next.filter((next) => next > i).map((next) => SPOTS[next]!)) {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      const [ux, uz] = [(to.x - from.x) / length, (to.z - from.z) / length];
      const spans = Math.max(1, Math.round(length / SPAN));
      const at = (along: number, y: number): Triple => [from.x + ux * along - uz * side, y, from.z + uz * along + ux * side];
      const free = (along: number) => Math.hypot(at(along, 0)[0] - STAGE.x, at(along, 0)[2] - STAGE.z) > STAGE.r + 1.2;
      const step = length / spans;
      const turn = Math.atan2(-uz, ux);
      for (let k = 0; k <= spans; k++) if (free(k * step)) {
        s.add('f', tube(0.03, 0.04, POLE, 6), '#fff3dc', { at: at(k * step, POLE / 2) });
        s.add('f', ball(0.07, 8), GOLD, { at: at(k * step, POLE) });
      }
      for (let k = 0; k < spans; k++) {
        if (!free(k * step) || !free((k + 1) * step)) continue;
        const flags = 6;
        const sag = (t: number) => POLE - 0.06 - 4 * 0.24 * t * (1 - t);
        for (let j = 0; j < flags; j++) {
          const [a, b] = [j / flags, (j + 1) / flags];
          const middle = (a + b) / 2;
          s.add('f', block(step / flags + 0.02, 0.02, 0.02), '#fff3dc', { at: at((k + middle) * step, (sag(a) + sag(b)) / 2), turn: [0, turn, Math.atan2(sag(b) - sag(a), step / flags)] });
          s.add('f', cone(0.15, 0.3, 3), FLAG_COLORS[n++ % FLAG_COLORS.length]!, { at: at((k + middle) * step, sag(middle) - 0.15), turn: [Math.PI, turn, 0], size: [1, 1, 0.12] });
        }
      }
    }
  });
  return s.mesh('f');
}

function nest(): THREE.Mesh {
  const s = new Shaper<'s'>().add('s', tube(0.6, 0.45, 0.3, 18), '#c98a4b', { at: [0, 0.16, 0] });
  for (const y of [0.1, 0.2, 0.3]) s.add('s', ring(0.5 + y * 0.35, 0.06), y === 0.2 ? '#e0a964' : '#b9793d', { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] });
  s.add('s', ring(0.62, 0.045, Math.PI), '#b9793d', { at: [0, 0.3, 0] });
  for (const side of [-1, 1]) s.add('s', cone(0.12, 0.26, 10), '#ff8fd0', { at: [side * 0.12, 0.94, 0.02], turn: [0, 0, side * 1.5] });
  return s.add('s', ball(0.08, 8), '#ff6b8b', { at: [0, 0.94, 0.05] }).mesh('s');
}

function rocketStand(): THREE.Mesh {
  const s = new Shaper<'s'>().add('s', block(1.3, 0.4, 0.55), WOOD, { at: [0, 0.2, 0] }).add('s', block(1.36, 0.08, 0.6), '#c98a4b', { at: [0, 0.4, 0] });
  s.add('s', star(0.15), GOLD, { at: [0, 0.21, 0.28] });
  DECO_COLORS.forEach((color, i) => {
    const [x, z] = [-0.5 + i * 0.2, i % 2 ? 0.1 : -0.1];
    const y = 0.75 + (i % 3) * 0.1;
    s.add('s', tube(0.012, 0.012, y, 5), '#8a5a35', { at: [x, 0.4 + y / 2, z] });
    s.add('s', tube(0.075, 0.075, 0.34, 12), color, { at: [x, 0.42 + y, z] });
    s.add('s', tube(0.078, 0.078, 0.06, 12), '#ffffff', { at: [x, 0.42 + y, z] });
    s.add('s', cone(0.1, 0.18, 12), GOLD, { at: [x, 0.68 + y, z] });
  });
  return s.mesh('s');
}

function pot(): THREE.Mesh {
  const s = new Shaper<'s'>();
  for (let i = 0; i < 4; i++) s.add('s', tube(0.07, 0.07, 1.1, 8), '#8a5a35', { at: [0, 0.09, 0], turn: [Math.PI / 2, 0, i * 0.785] });
  for (let i = 0; i < 6; i++) s.add('s', cone(0.11, 0.3, 8), i % 2 ? '#ffc93c' : '#f58220', { at: [Math.sin(i * 1.05) * 0.4, 0.24, Math.cos(i * 1.05) * 0.4] });
  s.add('s', dome(0.72), '#5c6b7a', { at: [0, 0.98, 0], turn: [Math.PI, 0, 0], size: [1, 1, 1] });
  s.add('s', new THREE.CylinderGeometry(0.71, 0.72, 0.22, 22, 1, true), '#5c6b7a', { at: [0, 1.07, 0] });
  s.add('s', ring(0.7, 0.06), '#7d8c9b', { at: [0, 1.18, 0], turn: [Math.PI / 2, 0, 0] });
  for (const side of [-1, 1]) s.add('s', ring(0.13, 0.035), '#7d8c9b', { at: [side * 0.8, 0.98, 0], turn: [0, 0, 0] });
  s.add('s', tube(0.03, 0.03, 0.9, 8), '#c98a4b', { at: [0.35, 1.45, -0.2], turn: [0.3, 0, -0.45] });
  return s.mesh('s');
}

const TIERS = [[1.2, 1.3, 0.95], [0.95, 1.15, 1.7], [0.68, 1, 2.4]] as const;
function bigTree(): THREE.Mesh {
  const s = new Shaper<'s'>().add('s', tube(0.16, 0.2, 0.5, 10), '#8a5a35', { at: [0, 0.25, 0] }).add('s', tube(0.42, 0.34, 0.28, 16), '#e4572e', { at: [0, 0.14, 0] });
  TIERS.forEach(([r, height, y], i) => s.add('s', cone(r, height, 20), i % 2 ? '#379a61' : '#2f8f57', { at: [0, y, 0] }));
  return s.add('s', star(0.26), GOLD, { at: [0, 3.08, 0] }).mesh('s');
}
/** A place in the tree: round and round from the bottom up, mostly on the side that children see. */
function branch(i: number): Triple {
  const tier = i % 3;
  const [r, height, y] = TIERS[tier]!;
  const step = Math.floor(i / 3);
  const up = 0.16 + (step % 2) * 0.24;
  const a = ((step * 0.618 + tier * 0.21) % 1) * 4.2 - 2.1;
  const out = r * (1 - up) + 0.02;
  return [Math.sin(a) * out, y - height / 2 + up * height, Math.cos(a) * out];
}

/** Everything that only stands in the village around the last day of a season. */
export class FestivalView {
  readonly group = new THREE.Group();
  readonly occluders: Occluder[];
  private readonly flags = bunting();
  private readonly stages: Record<SeasonId, THREE.Mesh> = { spring: nest(), summer: rocketStand(), autumn: pot(), winter: bigTree() };
  private readonly eggs = instanced(ball(0.2, 14).scale(1, 1.3, 1), new THREE.MeshStandardMaterial({ roughness: 0.5 }), EGGS);
  private readonly stripes: THREE.InstancedMesh;
  private readonly twinkles: THREE.InstancedMesh;
  private readonly soup = new THREE.Mesh(new THREE.CircleGeometry(0.66, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.6 }));
  private readonly bits = instanced(ball(0.1, 8), new THREE.MeshStandardMaterial({ roughness: 0.7 }), CROP_IDS.length);
  private readonly baubles = instanced(ball(0.13, 12), new THREE.MeshStandardMaterial({ roughness: 0.35 }), ORNAMENT_PLACES);
  private readonly lights = instanced(ball(0.09, 8), new THREE.MeshBasicMaterial(), ORNAMENT_PLACES, false);
  private readonly stars = instanced(star(0.17), new THREE.MeshBasicMaterial(), ORNAMENT_PLACES, false);
  private readonly parcels: THREE.InstancedMesh;
  private readonly glow = new THREE.Mesh(glowPools([[STAGE.x, STAGE.z, 4.2]]), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
  private readonly at = new THREE.Object3D();
  private readonly color = new THREE.Color();

  constructor() {
    const stripes = new Shaper<'s'>();
    for (const [y, r] of [[-0.06, 0.196], [0.08, 0.186]] as const) stripes.add('s', ring(r, 0.018), '#ffffff', { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] });
    this.stripes = instanced(stripes.geometry('s'), paint, EGGS, false);
    this.twinkles = instanced(new Shaper<'t'>().add('t', jewel(0.13), '#ffe45e', { size: [0.45, 1.4, 0.45] }).add('t', jewel(0.13), '#ffe45e', { size: [1.2, 0.4, 0.4] }).geometry('t'), new THREE.MeshBasicMaterial({ vertexColors: true }), EGGS * 2, false);
    const parcel = new Shaper<'p'>().add('p', block(0.5, 0.4, 0.42), '#ffffff', { at: [0, 0.2, 0] }).add('p', block(0.12, 0.42, 0.44), GOLD, { at: [0, 0.2, 0] });
    for (const side of [-1, 1]) parcel.add('p', ball(0.09, 8), GOLD, { at: [side * 0.09, 0.45, 0], size: [1.2, 0.7, 0.6] });
    this.parcels = instanced(parcel.geometry('p'), paint.clone(), PARCELS.length);
    for (const mesh of Object.values(this.stages)) {
      mesh.position.set(STAGE.x, 0, STAGE.z);
      mesh.receiveShadow = true;
    }
    this.soup.position.set(STAGE.x, 1.14, STAGE.z);
    this.occluders = [{ mesh: this.stages.winter, x: STAGE.x, z: STAGE.z, halfWidth: 1, front: STAGE.z + 0.6, height: 3.2 }];
    this.group.add(this.flags, ...Object.values(this.stages), this.soup, this.glow, ...this.moving());
  }

  private moving(): THREE.InstancedMesh[] {
    return [this.eggs, this.stripes, this.twinkles, this.bits, this.baubles, this.lights, this.stars, this.parcels];
  }

  private put(mesh: THREE.InstancedMesh, [x, y, z]: Triple, color: string | null = null, turn: Triple = [0, 0, 0], size = 1): void {
    this.at.position.set(x, y, z);
    this.at.rotation.set(...turn);
    this.at.scale.setScalar(size);
    this.at.updateMatrix();
    if (color) mesh.setColorAt(mesh.count, this.color.set(color));
    mesh.setMatrixAt(mesh.count++, this.at.matrix);
  }

  update(world: World, time: number, lamps: boolean): void {
    const season = festivalOf(world);
    this.group.visible = seasonDay(world) >= SEASON_DAYS - 2;
    if (!this.group.visible) return;
    const meshes = this.moving();
    for (const mesh of meshes) mesh.count = 0;
    for (const id of SEASON_IDS) this.stages[id].visible = id === season;
    this.soup.visible = season === 'autumn';
    this.glow.visible = lamps && season !== null;
    if (season === 'spring') this.showEggs(world, time);
    if (season === 'autumn') this.showSoup(world, time);
    if (season === 'winter') this.showTree(world, time);
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private showEggs({ party, clock, ...world }: World, time: number): void {
    const egg = (at: Triple, color: number, turn: Triple, size = 1) => {
      this.put(this.eggs, at, DECO_COLORS[color]!, turn, size);
      this.put(this.stripes, at, null, turn, size);
    };
    const sparkle = eggsSparkle({ party, clock, ...world });
    party.eggs.forEach(({ x, z, color }, i) => {
      egg([x, 0.27, z], color, [0, 0, Math.sin(time * 2 + i) * 0.12]);
      if (sparkle) for (const side of [-1, 1]) this.put(this.twinkles, [x + side * 0.32, 0.65 + Math.sin(time * 1.6 + i + side) * 0.15, z + 0.1], null, [0, 0, 0], 0.9 + Math.sin(time * 2.4 + i * 1.7 + side) * 0.3);
    });
    // What was found lies in the nest.
    for (let i = 0; i < Math.min(party.found, EGGS - party.eggs.length); i++) {
      const a = i * 2.4;
      const out = i < 1 ? 0 : i < 5 ? 0.24 : 0.4;
      egg([STAGE.x + Math.sin(a) * out, i < 5 ? 0.5 : 0.4, STAGE.z + Math.cos(a) * out], i % DECO_COLORS.length, [0.5, a, 0.3], 0.8);
    }
  }

  private showSoup({ party }: World, time: number): void {
    // The more kinds, the richer its colour.
    (this.soup.material as THREE.MeshStandardMaterial).color.set('#e9cf8f').lerp(this.color.set('#f0853a'), Math.min(1, party.soup.length / 5));
    party.soup.forEach((id, i) => {
      const a = i * 2.4 + time * 0.15;
      const out = 0.16 + ((i * 0.37) % 1) * 0.38;
      this.put(this.bits, [STAGE.x + Math.sin(a) * out, 1.15 + Math.sin(time * 2 + i) * 0.025, STAGE.z + Math.cos(a) * out], SOUP_COLORS[id]);
    });
  }

  private showTree(world: World, time: number): void {
    world.party.hung.forEach((kind, i) => {
      const [x, y, z] = branch(i);
      const at: Triple = [STAGE.x + x, y, STAGE.z + z];
      const turn = Math.atan2(x, z);
      if (kind === 5) this.put(this.stars, at, ORNAMENTS[5], [0, turn, Math.sin(time * 1.5 + i) * 0.15]);
      else if (kind === 4) this.put(this.lights, at, ORNAMENTS[4], [0, 0, 0], 1 + Math.sin(time * 1.5 + i) * 0.15);
      else this.put(this.baubles, at, ORNAMENTS[kind]!);
    });
    for (const { slot } of world.players.filter((player) => hasParcel(world, player))) {
      const { x, z } = PARCELS[slot];
      this.put(this.parcels, [x, 0, z], slot === 0 ? '#ff8fab' : '#8fc8ff', [0, slot === 0 ? 0.25 : -0.25, 0]);
    }
  }
}

const SOUP_COLORS: Record<(typeof CROP_IDS)[number], string> = {
  carrot: '#f58220', sunflower: '#ffd02e', wheat: '#e8c25a', strawberry: '#e63946', tomato: '#e4402e', cabbage: '#9fd36a', pumpkin: '#f0932b', watermelon: '#ff5d73', pineapple: '#ffd93d',
};
