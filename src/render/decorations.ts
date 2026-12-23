import * as THREE from 'three';
import { DECO_COLORS, DECO_KINDS, DECORATIONS, MAX_DECORATIONS } from '../data/decorations';
import { findTarget } from '../sim/targeting';
import type { Decoration, DecoKind, World } from '../sim/types';
import { instanced } from './crops';
import { glowPools } from './props';
import { ball, block, cone, dome, pill, ring, Shaper, star, type Triple, tube } from './shaper';

/** Parts in these two colours take the piece's own colour, the second a little darker. */
const OWN = '#ff00ff';
const OWN_DARK = '#990099';
const WOOD = '#c98a4b';
const LIGHT_WOOD = '#dba768';
const DARK_WOOD = '#7d4f2b';
const STONE = '#b4bec9';
const LEAF = '#5aa845';
const WATER = '#5cc4e8';

type Add = (shape: THREE.BufferGeometry, color: string, at: Triple, turn?: Triple, size?: Triple) => void;

/** All pieces stand on the ground and face +z. */
const MODELS: Record<DecoKind, (add: Add) => void> = {
  flowerBed(add) {
    add(block(0.92, 0.14, 0.92), DARK_WOOD, [0, 0.07, 0]);
    add(block(0.8, 0.04, 0.8), '#8a5a35', [0, 0.14, 0]);
    for (let i = 0; i < 9; i++) {
      const [x, z] = [((i % 3) - 1) * 0.27, (Math.floor(i / 3) - 1) * 0.27];
      add(tube(0.014, 0.014, 0.2, 5), LEAF, [x, 0.25, z]);
      add(ball(0.085, 8), i % 2 ? '#ffffff' : OWN, [x, 0.37, z], [0, 0, 0], [1, 0.6, 1]);
      add(ball(0.04, 6), '#ffc93c', [x, 0.41, z]);
      add(ball(0.06, 6), LEAF, [x + 0.07, 0.19, z], [0, 0, 0.5], [1.3, 0.4, 0.8]);
    }
  },
  bush(add) {
    for (const [x, y, z, r] of [[-0.18, 0.26, 0, 0.27], [0.18, 0.26, 0.05, 0.27], [0, 0.42, -0.03, 0.29], [0, 0.24, -0.18, 0.25]] as const) add(ball(r, 12), LEAF, [x, y, z]);
    for (let i = 0; i < 11; i++) add(ball(0.05, 6), OWN, [Math.sin(i * 2.4) * 0.36, 0.2 + ((i * 0.13) % 0.42), Math.cos(i * 2.4) * 0.34]);
  },
  smallTree(add) {
    add(tube(0.07, 0.1, 0.75, 10), DARK_WOOD, [0, 0.37, 0]);
    add(ball(0.42, 14), LEAF, [0, 1.05, 0]);
    add(ball(0.3, 12), '#6bbb5b', [0.14, 1.35, 0.05]);
    for (let i = 0; i < 9; i++) add(ball(0.065, 8), OWN, [Math.sin(i * 2.4) * 0.4, 0.88 + ((i * 0.17) % 0.5), Math.cos(i * 2.4) * 0.38]);
  },
  steppingStones(add) {
    for (const [x, z, r, own] of [[-0.24, -0.2, 0.2, 0], [0.2, -0.05, 0.22, 1], [-0.1, 0.28, 0.17, 0]] as const) {
      add(tube(r * 0.9, r, 0.07, 9), own ? OWN : STONE, [x, 0.035, z]);
    }
  },
  bench(add) {
    for (let i = 0; i < 3; i++) add(block(1.4, 0.05, 0.11), OWN, [0, 0.4, -0.08 + i * 0.13]);
    for (const y of [0.6, 0.76]) add(block(1.4, 0.11, 0.05), OWN, [0, y, -0.21 - (y - 0.6) * 0.3], [-0.2, 0, 0]);
    for (const x of [-0.58, 0.58]) {
      add(block(0.07, 0.4, 0.34), DARK_WOOD, [x, 0.2, 0.02]);
      add(block(0.07, 0.5, 0.06), DARK_WOOD, [x, 0.62, -0.26], [-0.2, 0, 0]);
    }
  },
  picnicTable(add) {
    add(block(1.4, 0.06, 0.6), LIGHT_WOOD, [0, 0.66, 0]);
    add(block(0.5, 0.012, 0.62), OWN, [0, 0.7, 0]);
    for (const z of [-0.62, 0.62]) add(block(1.4, 0.05, 0.26), WOOD, [0, 0.36, z]);
    for (const x of [-0.5, 0.5]) {
      for (const side of [-1, 1]) add(block(0.07, 0.75, 0.07), DARK_WOOD, [x, 0.33, side * 0.3], [side * 0.45, 0, 0]);
      add(block(0.06, 0.06, 1.3), DARK_WOOD, [x, 0.32, 0]);
    }
    add(ball(0.08, 8), '#e4572e', [0.3, 0.76, 0.05]);
    add(ball(0.08, 8), '#ffc93c', [0.42, 0.76, -0.06]);
  },
  swing(add) {
    for (const x of [-0.8, 0.8]) for (const side of [-1, 1]) add(tube(0.045, 0.05, 1.95, 8), OWN, [x, 0.93, side * 0.2], [-side * 0.22, 0, 0]);
    add(tube(0.05, 0.05, 1.8, 8), OWN_DARK, [0, 1.87, 0], [0, 0, Math.PI / 2]);
  },
  lantern(add) {
    add(tube(0.13, 0.17, 0.08, 10), '#4a5568', [0, 0.04, 0]);
    add(tube(0.035, 0.04, 0.85, 8), '#4a5568', [0, 0.45, 0]);
    add(block(0.24, 0.04, 0.24), OWN, [0, 0.89, 0]);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) add(block(0.025, 0.26, 0.025), OWN, [x * 0.1, 1.03, z * 0.1]);
    add(cone(0.2, 0.16, 4), OWN, [0, 1.24, 0], [0, Math.PI / 4, 0]);
  },
  stringLights(add) {
    for (const x of [-1.33, 1.33]) {
      add(tube(0.045, 0.055, 1.9, 8), OWN, [x, 0.95, 0]);
      add(ball(0.08, 8), OWN_DARK, [x, 1.93, 0]);
    }
    for (let i = 0; i < 12; i++) {
      const [a, b] = [-1.33 + (i / 12) * 2.66, -1.33 + ((i + 1) / 12) * 2.66];
      const sag = (x: number) => 1.45 + (x / 1.33) ** 2 * 0.42;
      add(tube(0.012, 0.012, Math.hypot(b - a, sag(b) - sag(a)), 5), '#4a5568', [(a + b) / 2, (sag(a) + sag(b)) / 2, 0], [0, 0, Math.PI / 2 + Math.atan2(sag(b) - sag(a), b - a)]);
    }
  },
  campfire(add) {
    for (let i = 0; i < 8; i++) add(ball(0.11, 7), i % 2 ? OWN : STONE, [Math.sin(i * 0.785) * 0.4, 0.07, Math.cos(i * 0.785) * 0.4], [0, i, 0], [1.1, 0.8, 0.9]);
    for (let i = 0; i < 3; i++) add(pill(0.055, 0.42), DARK_WOOD, [0, 0.1, 0], [Math.PI / 2 - 0.15, 0, i * 1.05]);
  },
  fountain(add) {
    add(tube(1.05, 1.1, 0.32, 24), STONE, [0, 0.16, 0]);
    add(ring(1.0, 0.09), OWN, [0, 0.34, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.93, 0.93, 0.02, 24), WATER, [0, 0.33, 0]);
    add(tube(0.12, 0.2, 0.75, 12), STONE, [0, 0.65, 0]);
    add(tube(0.45, 0.16, 0.18, 18), STONE, [0, 1.05, 0]);
    add(ring(0.44, 0.045), OWN, [0, 1.14, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 18), WATER, [0, 1.13, 0]);
    add(ball(0.1, 10), OWN, [0, 1.25, 0]);
  },
  scarecrow(add) {
    add(tube(0.04, 0.045, 1.3, 8), DARK_WOOD, [0, 0.65, 0]);
    add(tube(0.035, 0.035, 1, 8), DARK_WOOD, [0, 0.95, 0], [0, 0, Math.PI / 2]);
    add(tube(0.17, 0.24, 0.5, 12), OWN, [0, 0.8, 0], [0, 0, 0], [1, 1, 0.75]);
    for (const side of [-1, 1]) {
      add(tube(0.08, 0.09, 0.32, 10), OWN, [side * 0.27, 0.95, 0], [0, 0, Math.PI / 2]);
      add(cone(0.08, 0.16, 7), '#f0c850', [side * 0.49, 0.95, 0], [0, 0, side * Math.PI / 2]);
      add(ball(0.025, 6), '#2f2f3a', [side * 0.07, 1.29, 0.17]);
    }
    add(ball(0.19, 12), '#f0d9a0', [0, 1.26, 0]);
    add(cone(0.03, 0.12, 6), '#f58220', [0, 1.24, 0.22], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 16), WOOD, [0, 1.39, 0]);
    add(cone(0.19, 0.28, 12), WOOD, [0, 1.53, 0]);
  },
  balloonArch(add) {
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      add(ball(0.17, 10), [OWN, '#ffffff', OWN_DARK][i % 3]!, [Math.cos(a) * 1.05, 0.2 + Math.sin(a) * 1.75, (i % 2) * 0.08 - 0.04]);
    }
    for (const x of [-1.05, 1.05]) add(tube(0.14, 0.18, 0.12, 10), STONE, [x, 0.06, 0]);
  },
  snowman(add) {
    add(ball(0.34, 14), '#ffffff', [0, 0.31, 0]);
    add(ball(0.25, 14), '#ffffff', [0, 0.75, 0]);
    add(ball(0.19, 14), '#ffffff', [0, 1.1, 0]);
    add(cone(0.035, 0.2, 7), '#f58220', [0, 1.09, 0.27], [Math.PI / 2, 0, 0]);
    for (const side of [-1, 1]) {
      add(ball(0.024, 6), '#2f2f3a', [side * 0.07, 1.16, 0.165]);
      add(tube(0.018, 0.022, 0.4, 5), DARK_WOOD, [side * 0.38, 0.85, 0], [0, 0, -side * 1]);
    }
    for (const y of [0.68, 0.8]) add(ball(0.026, 6), '#2f2f3a', [0, y, 0.245]);
    add(ring(0.17, 0.05), OWN, [0, 0.95, 0], [Math.PI / 2, 0, 0]);
    add(block(0.09, 0.27, 0.05), OWN, [0.1, 0.8, 0.23], [-0.15, 0, 0]);
    add(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 14), '#2f2f3a', [0, 1.25, 0]);
    add(tube(0.14, 0.15, 0.22, 14), '#2f2f3a', [0, 1.36, 0]);
    add(tube(0.153, 0.155, 0.05, 14), OWN, [0, 1.29, 0]);
  },
  trough(add) {
    add(block(1.36, 0.3, 0.5), OWN, [0, 0.27, 0]);
    add(block(1.24, 0.02, 0.38), WATER, [0, 0.43, 0]);
    for (const z of [-0.23, 0.23]) add(block(1.4, 0.07, 0.06), OWN_DARK, [0, 0.44, z]);
    for (const x of [-0.66, 0.66]) add(block(0.07, 0.07, 0.5), OWN_DARK, [x, 0.44, 0]);
    for (const x of [-0.5, 0.5]) add(block(0.12, 0.14, 0.56), DARK_WOOD, [x, 0.07, 0]);
  },
  hutch(add) {
    add(block(1.2, 0.7, 0.9), LIGHT_WOOD, [0, 0.42, -0.02]);
    for (const x of [-0.5, 0.5]) for (const z of [-0.36, 0.34]) add(block(0.1, 0.14, 0.1), DARK_WOOD, [x, 0.05, z]);
    for (const side of [-1, 1]) add(block(0.86, 0.07, 1.12), OWN, [side * 0.34, 0.96, 0], [0, 0, -side * 0.62]);
    add(block(0.8, 0.45, 0.86), LIGHT_WOOD, [0, 0.8, -0.02], [0, 0, 0], [0.62, 0.7, 1]);
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 16), '#5b3a22', [0, 0.47, 0.435], [Math.PI / 2, 0, 0]);
    add(block(0.44, 0.34, 0.03), '#5b3a22', [0, 0.3, 0.435]);
    add(block(0.42, 0.06, 0.05), '#f0c850', [0, 0.15, 0.45]);
    add(star(0.09), '#fff3dc', [0, 0.84, 0.43]);
  },
  gnome(add) {
    add(tube(0.12, 0.18, 0.3, 12), '#3a6ea5', [0, 0.17, 0]);
    add(ball(0.13, 12), '#f6cba6', [0, 0.42, 0]);
    add(cone(0.13, 0.26, 12), '#ffffff', [0, 0.28, 0.08], [Math.PI, 0, 0]);
    add(ball(0.04, 8), '#e8a07a', [0, 0.42, 0.14]);
    add(cone(0.16, 0.42, 12), OWN, [0, 0.69, 0]);
    for (const side of [-1, 1]) add(ball(0.018, 6), '#2f2f3a', [side * 0.05, 0.46, 0.12]);
  },
  goldenCapybara(add) {
    const [gold, deep] = ['#f3b21a', '#d9920f'];
    add(block(0.84, 0.22, 1.14), STONE, [0, 0.11, 0]);
    add(block(0.86, 0.05, 1.16), OWN, [0, 0.22, 0]);
    add(pill(0.28, 0.38), gold, [0, 0.62, -0.1], [Math.PI / 2, 0, 0]);
    add(pill(0.17, 0.16), gold, [0, 0.87, 0.38], [Math.PI / 2, 0, 0]);
    add(ball(0.14, 12), deep, [0, 0.84, 0.53], [0, 0, 0], [1, 0.95, 0.6]);
    for (const side of [-1, 1]) {
      add(ball(0.05, 8), deep, [side * 0.13, 1.03, 0.25]);
      add(ball(0.03, 8), '#5b3a22', [side * 0.145, 0.94, 0.42]);
      for (const z of [-0.3, 0.14]) add(tube(0.075, 0.075, 0.24, 8), deep, [side * 0.16, 0.34, z]);
    }
    add(ball(0.085, 10), '#ffe58a', [0, 1.1, 0.33]);
  },
};

/** Lights: where they hang, and how far they shine. */
const LIGHTS: Partial<Record<DecoKind, { points: Triple[]; reach: number }>> = {
  lantern: { points: [[0, 1.03, 0]], reach: 2.6 },
  stringLights: { points: [-1, -0.67, -0.33, 0, 0.33, 0.67, 1].map((x): Triple => [x, 1.38 + (x / 1.33) ** 2 * 0.42, 0]), reach: 2.8 },
  campfire: { points: [], reach: 3 },
};
const DROPS = 16;
const SWING_TOP = 1.87;

/** How far a used swing leans now. People on it lean along. */
export const swingAngle = (time: number): number => Math.sin(time * 2.4) * 0.5;

/** Turns the marked colours into white plus a number that says how much of the piece's own colour goes there. */
function markOwnColor(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const colors = geometry.getAttribute('color');
  const own = new Float32Array(colors.count);
  for (let i = 0; i < colors.count; i++) {
    const [r, g, b] = [colors.getX(i), colors.getY(i), colors.getZ(i)];
    if (g > 0.001 || Math.abs(r - b) > 0.001 || r < 0.1) continue;
    own[i] = 1;
    const shade = r > 0.9 ? 1 : 0.62;
    colors.setXYZ(i, shade, shade, shade);
  }
  return geometry.setAttribute('own', new THREE.BufferAttribute(own, 1));
}

function build(kind: DecoKind): THREE.BufferGeometry {
  const s = new Shaper<'d'>();
  MODELS[kind]((shape, color, at, turn, size) => s.add('d', shape, color, { at, turn, size }));
  return markOwnColor(s.geometry('d'));
}

/** Like the paint of everything else, but only marked parts take the colour of their piece. */
function ownPaint(options: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide, ...options });
  const usual = 'vColor.rgb *= instanceColor.rgb;';
  if (!THREE.ShaderChunk.color_vertex.includes(usual)) throw new Error('three.js colours its instances in another way now');
  material.onBeforeCompile = (shader) => {
    const chunk = THREE.ShaderChunk.color_vertex.replace(usual, 'vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, own );');
    shader.vertexShader = `attribute float own;\n${shader.vertexShader.replace('#include <color_vertex>', chunk)}`;
  };
  return material;
}

/** Everything the children place to make the village their own. */
export class DecorationView {
  readonly group = new THREE.Group();
  private readonly pieces = new Map<DecoKind, THREE.InstancedMesh>();
  /** See-through pieces show where the next one goes. */
  private readonly ghosts = new Map<DecoKind, THREE.InstancedMesh>();
  private readonly seats: THREE.InstancedMesh;
  private readonly flames: THREE.InstancedMesh;
  private readonly drops: THREE.InstancedMesh;
  private readonly bulbs: THREE.InstancedMesh;
  private readonly glow: THREE.InstancedMesh;
  private readonly bulbColors = { on: new THREE.Color('#ffe08a'), off: new THREE.Color('#fff6df') };
  private readonly colors = DECO_COLORS.map((color) => new THREE.Color(color));
  private readonly at = new THREE.Object3D();
  private readonly turned = new THREE.Vector3();

  constructor() {
    const material = ownPaint();
    const see = ownPaint({ transparent: true, opacity: 0.5, depthWrite: false });
    for (const kind of DECO_KINDS) {
      const geometry = build(kind);
      this.pieces.set(kind, instanced(geometry, material, MAX_DECORATIONS));
      const ghost = instanced(geometry, see, 2);
      ghost.castShadow = false;
      this.ghosts.set(kind, ghost);
    }
    // Hangs from its beam, so it can swing around that.
    const seat = new Shaper<'s'>().add('s', block(0.62, 0.05, 0.26), '#e4572e', { at: [0, 0.43 - SWING_TOP, 0] });
    for (const x of [-0.27, 0.27]) seat.add('s', tube(0.014, 0.014, 1.43, 5), '#8d99ae', { at: [x, (0.44 - SWING_TOP) / 2, 0] });
    this.seats = instanced(seat.geometry('s'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), MAX_DECORATIONS);
    const flame = new Shaper<'f'>()
      .add('f', cone(0.2, 0.6, 9), '#f58220', { at: [0, 0.4, 0] })
      .add('f', dome(0.2), '#f58220', { at: [0, 0.11, 0], turn: [Math.PI, 0, 0] })
      .add('f', cone(0.12, 0.36, 8), '#ffd93d', { at: [0.03, 0.32, 0.12] });
    const plain = () => new THREE.MeshBasicMaterial({ vertexColors: true });
    this.flames = instanced(flame.geometry('f'), plain(), MAX_DECORATIONS);
    this.drops = instanced(new Shaper<'d'>().add('d', ball(0.045, 6), '#bdeafc').geometry('d'), plain(), MAX_DECORATIONS * DROPS);
    this.bulbs = instanced(ball(0.08, 8), new THREE.MeshBasicMaterial(), MAX_DECORATIONS * 7);
    this.glow = instanced(glowPools([[0, 0, 1]]), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_DECORATIONS);
    for (const mesh of [this.flames, this.drops, this.bulbs, this.glow]) mesh.castShadow = false;
    this.group.add(...this.all());
  }

  private all(): THREE.InstancedMesh[] {
    return [...this.pieces.values(), ...this.ghosts.values(), this.seats, this.flames, this.drops, this.bulbs, this.glow];
  }

  private put(mesh: THREE.InstancedMesh, x: number, y: number, z: number, turn = 0, lean = 0, size: Triple = [1, 1, 1]): void {
    this.at.position.set(x, y, z);
    this.at.rotation.set(lean, turn, 0, 'YXZ');
    this.at.scale.set(...size);
    this.at.updateMatrix();
    mesh.setMatrixAt(mesh.count++, this.at.matrix);
  }

  update(world: World, time: number, lamps: boolean): void {
    const meshes = this.all();
    for (const mesh of meshes) mesh.count = 0;
    const used = new Set([...world.players, ...world.villagers].flatMap((p) => (p.seat ? [p.seat.id] : [])));
    for (const deco of world.decorations) {
      const turn = (deco.turn * Math.PI) / 2;
      const mesh = this.pieces.get(deco.kind)!;
      mesh.setColorAt(mesh.count, this.colors[deco.color]!);
      this.put(mesh, deco.gx, 0, deco.gz, turn);
      this.lively(deco, turn, time, lamps, used.has(deco.id));
    }
    for (const player of world.players) {
      const target = player.held === 'decoBox' && !player.inBed ? findTarget(world, player.slot) : null;
      if (target?.kind !== 'placeDeco') continue;
      const mesh = this.ghosts.get(target.deco)!;
      mesh.setColorAt(mesh.count, this.colors[player.decoColor]!);
      this.put(mesh, target.gx, 0.03 + Math.sin(time * 4) * 0.03, target.gz, (target.turn * Math.PI) / 2);
    }
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** The parts that move or shine. */
  private lively({ id, kind, gx, gz }: Decoration, turn: number, time: number, lamps: boolean, used: boolean): void {
    if (kind === 'swing') this.put(this.seats, gx, SWING_TOP, gz, turn, used ? swingAngle(time) : Math.sin(time + id) * 0.04);
    if (kind === 'campfire') this.put(this.flames, gx, 0.05, gz, time * 0.7 + id, 0, [1, 0.9 + Math.sin(time * 7 + id) * 0.12 + Math.sin(time * 11) * 0.06, 1]);
    if (kind === 'fountain')
      for (let i = 0; i < DROPS; i++) {
        const age = (time * 0.8 + i / DROPS) % 1;
        const a = i * 2.4;
        const out = 0.1 + age * 0.68;
        this.put(this.drops, gx + Math.sin(a) * out, 1.3 + age * 1.5 - age * age * 2.4, gz + Math.cos(a) * out);
      }
    const light = LIGHTS[kind];
    if (!light) return;
    for (const point of light.points) {
      const { x, y, z } = this.turned.set(...point).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
      this.bulbs.setColorAt(this.bulbs.count, lamps ? this.bulbColors.on : this.bulbColors.off);
      this.put(this.bulbs, gx + x, y, gz + z);
    }
    if (lamps) this.put(this.glow, gx, 0, gz, 0, 0, [light.reach, 1, light.reach]);
  }
}

export const seatHeight = (kind: DecoKind, spot: number): number => DECORATIONS[kind].seats?.[spot]?.height ?? 0;
