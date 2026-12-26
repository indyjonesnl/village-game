import * as THREE from 'three';
import { CROP_IDS } from '../data/crops';
import { FARM_FIELD, PLOTS } from '../data/farms';
import { TILE, tileCenter } from '../data/layout';
import { canWater, isRipe, isWet, ripeAt } from '../sim/farming';
import { ownColor } from '../sim/packs';
import { inSeason } from '../sim/seasons';
import type { CropId, World } from '../sim/types';
import { farmTiles, FIELD_IDEAS, fieldFor } from '../sim/world';
import { ball, block, cone, jewel, paint, pill, ring, Shaper, tube } from './shaper';

const MAX_TILES = fieldFor(FIELD_IDEAS).length + PLOTS * farmTiles(0, FARM_FIELD.length).length;
const STAGES = 4;
const LEAF = '#5fb548';
const DEEP = '#3f8f3a';
const SOIL_DRY = new THREE.Color('#b98a5a');
const SOIL_WET = new THREE.Color('#7a5233');

export function cropShape(id: CropId, stage: number): THREE.BufferGeometry {
  const s = new Shaper<'crop'>();
  const leaves = (count: number, length: number, lean: number, y = 0, color = LEAF, width = 0.35) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.4;
      const reach = Math.sin(lean) * length * 0.5;
      s.add('crop', ball(length / 2, 8), color, {
        at: [Math.sin(a) * reach, y + Math.cos(lean) * length * 0.5, Math.cos(a) * reach],
        turn: [Math.cos(a) * lean, 0, -Math.sin(a) * lean],
        size: [width, 1, width],
      });
    }
  };
  if (stage === 0) {
    leaves(2, 0.22, 0.7);
    return s.geometry('crop');
  }
  const big = stage / 3;
  switch (id) {
    case 'carrot':
      leaves(6, 0.3 + big * 0.3, 0.45, stage === 3 ? 0.18 : 0, DEEP, 0.22);
      if (stage === 3) s.add('crop', cone(0.17, 0.4), '#f58220', { at: [0, 0.06, 0], turn: [Math.PI, 0, 0] }).add('crop', ball(0.17), '#f58220', { at: [0, 0.22, 0], size: [1, 0.45, 1] });
      break;
    case 'sunflower': {
      const height = 0.35 + big * 0.75;
      s.add('crop', tube(0.03, 0.04, height, 8), DEEP, { at: [0, height / 2, 0] });
      leaves(3, 0.35, 1.05, height * 0.25);
      if (stage === 2) s.add('crop', ball(0.1), LEAF, { at: [0, height, 0] });
      if (stage === 3) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          s.add('crop', ball(0.1, 8), '#ffd02e', { at: [Math.sin(a) * 0.21, height + Math.cos(a) * 0.2, 0.05 - Math.cos(a) * 0.06], turn: [-0.3, 0, -a], size: [0.6, 1.1, 0.3] });
        }
        s.add('crop', ball(0.15), '#6b4226', { at: [0, height, 0.08], turn: [-0.3, 0, 0], size: [1, 1, 0.45] });
      }
      break;
    }
    case 'wheat': {
      const height = 0.35 + big * 0.5;
      const color = stage === 3 ? '#e8b93c' : stage === 2 ? '#a9c457' : LEAF;
      for (let i = 0; i < 9; i++) {
        const [x, z] = [((i % 3) - 1) * 0.24 + Math.sin(i * 5) * 0.05, (Math.floor(i / 3) - 1) * 0.24 + Math.cos(i * 3) * 0.05];
        s.add('crop', tube(0.014, 0.02, height, 5), color, { at: [x, height / 2, z] });
        if (stage === 1) s.add('crop', ball(0.07, 6), LEAF, { at: [x, height, z], size: [0.4, 1.6, 0.4] });
        else for (let j = 0; j < 4; j++) s.add('crop', ball(0.055, 6), stage === 3 ? '#f3cc55' : color, { at: [x + (j % 2 ? 0.028 : -0.028), height + j * 0.06, z], size: [0.7, 1.1, 0.7] });
      }
      break;
    }
    case 'strawberry':
      leaves(7, 0.28 + big * 0.18, 0.95, 0, LEAF, 0.5);
      if (stage === 2) for (let i = 0; i < 3; i++) s.add('crop', ball(0.045, 8), '#ffffff', { at: [Math.sin(i * 2.1) * 0.2, 0.28, Math.cos(i * 2.1) * 0.2] });
      if (stage === 3)
        for (let i = 0; i < 5; i++) {
          const a = i * 1.257 + 0.2;
          s.add('crop', cone(0.1, 0.2, 10), '#e63946', { at: [Math.sin(a) * 0.3, 0.17, Math.cos(a) * 0.3], turn: [Math.PI, 0, 0] });
          s.add('crop', ball(0.1, 10), '#e63946', { at: [Math.sin(a) * 0.3, 0.27, Math.cos(a) * 0.3], size: [1, 0.5, 1] });
        }
      break;
    case 'tomato': {
      const height = 0.4 + big * 0.6;
      s.add('crop', tube(0.025, 0.03, height + 0.1, 6), '#a06a3f', { at: [0.05, height / 2 + 0.05, -0.05] });
      for (let level = 0; level <= stage; level++) leaves(4, 0.34, 1.05, (level / 3) * height * 0.8, level % 2 ? DEEP : LEAF, 0.45);
      const fruit = (r: number, color: string) => {
        for (let i = 0; i < 6; i++) {
          const a = i * 2.4 + 0.5;
          const y = 0.2 + (i / 6) * height * 0.75;
          s.add('crop', ball(r, 10), color, { at: [Math.sin(a) * 0.22, y, Math.cos(a) * 0.22], size: [1, 0.88, 1] });
          s.add('crop', cone(r * 0.5, r * 0.35, 5), DEEP, { at: [Math.sin(a) * 0.22, y + r * 0.92, Math.cos(a) * 0.22] });
        }
      };
      if (stage === 2) fruit(0.055, '#b7cf5a');
      if (stage === 3) fruit(0.115, '#e23b2e');
      break;
    }
    case 'watermelon':
      leaves(6, 0.4 + big * 0.12, 1.25, 0, LEAF, 0.6);
      if (stage >= 2) {
        const r = stage === 3 ? 0.36 : 0.15;
        const long: [number, number, number] = [1.32, 1, 1];
        s.add('crop', ball(r, 18), '#58ad4b', { at: [0, r * 0.92, 0], size: long });
        for (let i = 0; i < 5; i++) s.add('crop', ring(r * 0.985, r * 0.075), '#256b34', { at: [0, r * 0.92, 0], turn: [(i / 5) * Math.PI, 0, 0], size: long });
        s.add('crop', tube(0.02, 0.03, 0.14, 6), DEEP, { at: [-r * 1.36, r * 1.1, 0], turn: [0, 0, 0.9] });
      }
      break;
    case 'pineapple': {
      const spikes = (count: number, length: number, lean: number, y: number, color: string) => {
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + y * 5;
          s.add('crop', cone(0.055, length, 5), color, { at: [Math.sin(a) * Math.sin(lean) * length * 0.5, y + Math.cos(lean) * length * 0.5, Math.cos(a) * Math.sin(lean) * length * 0.5], turn: [Math.cos(a) * lean, 0, -Math.sin(a) * lean], size: [1, 1, 0.6] });
        }
      };
      spikes(9, 0.45 + big * 0.3, 1.05, 0, DEEP);
      spikes(6, 0.4 + big * 0.25, 0.55, 0, LEAF);
      if (stage >= 2) {
        const r = stage === 3 ? 0.21 : 0.1;
        s.add('crop', ball(r, 14), stage === 3 ? '#f3b22c' : '#a8b84a', { at: [0, 0.3 + r * 1.2, 0], size: [1, 1.45, 1] });
        for (let i = 0; i < 26; i++) {
          const y = 1 - ((i + 0.5) / 26) * 2;
          const wide = Math.sqrt(1 - y * y);
          s.add('crop', cone(r * 0.17, r * 0.22, 4), stage === 3 ? '#d98e1c' : '#7f9438', { at: [Math.sin(i * 2.4) * wide * r, 0.3 + r * 1.2 + y * r * 1.45, Math.cos(i * 2.4) * wide * r], turn: [Math.PI / 2, i * 2.4, 0] });
        }
        spikes(7, r * 1.5, 0.45, 0.3 + r * 2.5, LEAF);
      }
      break;
    }
    case 'cabbage': {
      leaves(7, 0.34 + big * 0.2, 1.15, 0, '#6fb58a', 0.8);
      leaves(6, 0.26 + big * 0.16, 0.7, 0.04, '#8fcf8f', 0.85);
      if (stage >= 2) {
        const r = stage === 3 ? 0.29 : 0.15;
        s.add('crop', ball(r, 14), '#c4e8a4', { at: [0, r * 0.95, 0], size: [1, 0.9, 1] });
        for (let i = 0; i < 5; i++) s.add('crop', ring(r * 0.99, r * 0.045, Math.PI), '#eaf7d2', { at: [0, r * 0.95, 0], turn: [0, (i / 5) * Math.PI, 0], size: [1, 0.9, 1] });
      }
      break;
    }
    case 'pumpkin':
      leaves(5, 0.4 + big * 0.15, 1.2, 0, DEEP, 0.7);
      if (stage >= 2) {
        const r = stage === 3 ? 0.36 : 0.16;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          s.add('crop', ball(r * 0.62, 10), stage === 3 ? '#f7821b' : '#a8c34a', { at: [Math.sin(a) * r * 0.5, r * 0.75, Math.cos(a) * r * 0.5], size: [1, 1.2, 1] });
        }
        s.add('crop', tube(0.03, 0.05, 0.16, 8), DEEP, { at: [0, r * 1.6, 0], turn: [0, 0, 0.25] });
      }
      break;
  }
  return s.geometry('crop');
}

export function instanced(geometry: THREE.BufferGeometry, material: THREE.Material, count: number, shadow = true): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.count = 0;
  mesh.visible = false;
  mesh.castShadow = shadow;
  mesh.receiveShadow = !shadow;
  mesh.frustumCulled = false;
  return mesh;
}

/** The field: soil, crops, sprinklers and the little drops that say "I am thirsty". */
export class FieldView {
  readonly group = new THREE.Group();
  private readonly soil: THREE.InstancedMesh;
  private readonly crops = new Map<string, THREE.InstancedMesh>();
  private readonly drops: THREE.InstancedMesh;
  /** Twinkles beside crops that are in season. */
  private readonly twinkles: THREE.InstancedMesh;
  private readonly sprinklers: THREE.InstancedMesh;
  private readonly bigSprinklers: THREE.InstancedMesh;
  private readonly spray: THREE.InstancedMesh;
  /** Beside every crop that belongs to somebody, in their own colour. */
  private readonly flags: THREE.InstancedMesh;
  private readonly tint = new THREE.Color();
  private readonly at = new THREE.Object3D();

  constructor() {
    const soilMaterial = new THREE.MeshStandardMaterial({ roughness: 1 });
    this.soil = instanced(block(TILE * 0.92, 0.12, TILE * 0.92), soilMaterial, MAX_TILES, false);
    for (const id of CROP_IDS)
      for (let stage = 0; stage < STAGES; stage++) this.crops.set(`${id}${stage}`, instanced(cropShape(id, stage), paint, MAX_TILES));
    const drop = new Shaper<'drop'>().add('drop', ball(0.09, 10), '#38b6ff').add('drop', cone(0.078, 0.15, 10), '#38b6ff', { at: [0, 0.1, 0] });
    this.drops = instanced(drop.geometry('drop'), new THREE.MeshBasicMaterial({ vertexColors: true }), MAX_TILES);
    this.drops.castShadow = false;
    const twinkle = new Shaper<'t'>().add('t', jewel(0.11), '#ffd84a', { size: [0.45, 1.3, 0.45] }).add('t', jewel(0.11), '#ffd84a', { size: [1.1, 0.4, 0.4] });
    this.twinkles = instanced(twinkle.geometry('t'), new THREE.MeshBasicMaterial({ vertexColors: true }), MAX_TILES);
    this.twinkles.castShadow = false;
    const sprinkler = new Shaper<'s'>()
      .add('s', tube(0.16, 0.2, 0.08), '#5c6b7a')
      .add('s', tube(0.04, 0.05, 0.4, 8), '#8d99ae', { at: [0, 0.22, 0] })
      .add('s', pill(0.04, 0.4), '#4cc9f0', { at: [0, 0.44, 0], turn: [0, 0, Math.PI / 2] })
      .add('s', ball(0.07, 10), '#ffc93c', { at: [0, 0.46, 0] });
    this.sprinklers = instanced(sprinkler.geometry('s'), paint, MAX_TILES);
    const big = new Shaper<'s'>()
      .add('s', tube(0.26, 0.34, 0.12), '#5c6b7a')
      .add('s', tube(0.08, 0.11, 0.6, 10), '#8d99ae', { at: [0, 0.34, 0] })
      .add('s', ring(0.24, 0.045), '#3a7fe0', { at: [0, 0.6, 0], turn: [Math.PI / 2, 0, 0] })
      .add('s', pill(0.055, 0.62), '#3a7fe0', { at: [0, 0.68, 0], turn: [0, 0, Math.PI / 2] })
      .add('s', pill(0.055, 0.62), '#3a7fe0', { at: [0, 0.68, 0], turn: [Math.PI / 2, 0, 0] })
      .add('s', jewel(0.13), '#a06ee0', { at: [0, 0.84, 0] });
    this.bigSprinklers = instanced(big.geometry('s'), paint, MAX_TILES);
    const spray = new Shaper<'s'>();
    for (const side of [-1, 1])
      for (let i = 1; i <= 7; i++) spray.add('s', ball(0.05 - i * 0.003, 6), '#bdeafc', { at: [side * (0.24 + i * 0.2), 0.45 + i * 0.1 - i * i * 0.021, 0] });
    spray.add('s', ring(0.01, 0.005), '#bdeafc');
    this.spray = instanced(spray.geometry('s'), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8 }), MAX_TILES);
    this.spray.castShadow = false;
    const flag = new Shaper<'f'>().add('f', tube(0.014, 0.018, 0.5, 6), '#ffffff', { at: [0, 0.25, 0] }).add('f', cone(0.1, 0.24, 3), '#ffffff', { at: [0.12, 0.42, 0], turn: [0, 0, -Math.PI / 2], size: [1, 1, 0.25] });
    this.flags = instanced(flag.geometry('f'), paint, MAX_TILES);
    this.group.add(this.flags, this.soil, ...this.crops.values(), this.drops, this.twinkles, this.sprinklers, this.bigSprinklers, this.spray);
  }

  private put(mesh: THREE.InstancedMesh, x: number, y: number, z: number, turn = 0, scale = 1, stretch = 1) {
    this.at.position.set(x, y, z);
    this.at.rotation.set(0, turn, 0);
    this.at.scale.set(scale, scale * stretch, scale);
    this.at.updateMatrix();
    mesh.setMatrixAt(mesh.count++, this.at.matrix);
  }

  update(world: World, time: number): void {
    const meshes = [this.flags, this.soil, ...this.crops.values(), this.drops, this.twinkles, this.sprinklers, this.bigSprinklers, this.spray];
    for (const mesh of meshes) mesh.count = 0;
    // Alone in the village, everything is your own anyway.
    const shared = world.avatars.length > 1;
    world.tiles.forEach((tile, i) => {
      const { x, z } = tileCenter(tile);
      const wet = isWet(world, i);
      this.soil.setColorAt(this.soil.count, wet ? SOIL_WET : SOIL_DRY);
      this.put(this.soil, x, 0, z);
      if (tile.sprinkler) {
        this.put(tile.big ? this.bigSprinklers : this.sprinklers, x, 0.05, z, time * 2);
        if (tile.big) for (const turn of [0, Math.PI / 2]) this.put(this.spray, x, 0.05, z, time * 2 + turn, 1.85, 0.75);
        else this.put(this.spray, x, 0.05, z, time * 2);
      }
      const crop = tile.crop;
      if (!crop) return;
      const share = crop.growth / ripeAt(crop.id);
      const ripe = isRipe(crop);
      const stage = ripe ? 3 : Math.min(2, Math.floor(share * 3));
      const wobble = ripe ? 1 + Math.sin(time * 4 + i) * 0.06 : 1;
      const within = ripe ? 1 : 0.85 + ((share * 3) % 1) * 0.25;
      this.put(this.crops.get(`${crop.id}${stage}`)!, x, 0.05, z, (i * 1.7) % 0.6, within, wobble);
      const color = shared ? ownColor(world, crop.by) : undefined;
      if (color) {
        this.flags.setColorAt(this.flags.count, this.tint.set(color));
        this.put(this.flags, x - 0.42, 0.05, z + 0.42, Math.sin(time * 1.3 + i) * 0.25);
      }
      if (inSeason(world, crop.id)) this.put(this.twinkles, x - 0.38, 0.6 + Math.sin(time * 1.6 + i * 2) * 0.12, z + 0.2, 0, 0.75 + Math.sin(time * 2.4 + i * 1.7) * 0.3);
      if (canWater(world, i)) this.put(this.drops, x + 0.4, 0.75 + Math.sin(time * 3 + i) * 0.06, z);
    });
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const mesh of [this.soil, this.flags]) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
