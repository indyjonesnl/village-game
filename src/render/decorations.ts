import * as THREE from 'three';
import { DECO_COLORS, DECO_KINDS, DECORATIONS, MAX_DECORATIONS } from '../data/decorations';
import { isIndoors } from '../sim/house';
import { findTarget } from '../sim/targeting';
import type { Decoration, DecoKind, World } from '../sim/types';
import { instanced } from './crops';
import { glowPools } from './props';
import { ball, block, cone, dome, jewel, pill, ring, Shaper, star, type Triple, tube } from './shaper';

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
  chair(add) {
    add(block(0.56, 0.08, 0.54), OWN, [0, 0.43, 0.02]);
    for (const x of [-0.23, 0.23]) {
      add(block(0.06, 0.42, 0.06), WOOD, [x, 0.21, 0.23]);
      add(block(0.06, 1, 0.06), WOOD, [x, 0.5, -0.24]);
    }
    for (const y of [0.68, 0.88]) add(block(0.46, 0.12, 0.05), WOOD, [0, y, -0.24]);
  },
  sofa(add) {
    add(block(1.8, 0.26, 0.78), OWN_DARK, [0, 0.23, 0]);
    for (const x of [-0.38, 0.38]) add(pill(0.12, 0.5), OWN, [x, 0.4, 0.06], [0, 0, Math.PI / 2], [1, 1.02, 2.4]);
    add(pill(0.16, 1.36), OWN, [0, 0.72, -0.3], [0, 0, Math.PI / 2], [1.7, 1, 0.9]);
    for (const x of [-0.82, 0.82]) add(pill(0.12, 0.52), OWN, [x, 0.5, 0], [Math.PI / 2, 0, 0], [1, 1, 1.5]);
    for (const x of [-0.75, 0.75]) for (const z of [-0.28, 0.28]) add(tube(0.04, 0.03, 0.12, 8), DARK_WOOD, [x, 0.06, z]);
    add(block(0.3, 0.3, 0.1), '#fff3dc', [0.52, 0.65, -0.1], [-0.3, 0, 0.2]);
  },
  beanbag(add) {
    add(ball(0.44, 16), OWN, [0, 0.24, 0], [0, 0, 0], [1, 0.62, 1]);
    add(ball(0.32, 14), OWN, [0, 0.47, -0.2], [0, 0, 0], [1.1, 0.9, 0.6]);
    add(ball(0.05, 8), OWN_DARK, [0, 0.78, -0.22]);
  },
  cosyBed(add) {
    add(block(0.94, 0.24, 1.84), WOOD, [0, 0.2, 0]);
    add(block(0.86, 0.2, 1.74), '#ffffff', [0, 0.42, 0]);
    add(block(0.9, 0.12, 1.15), OWN, [0, 0.5, 0.29]);
    for (let i = 0; i < 6; i++) add(ball(0.06, 8), '#ffffff', [-0.28 + (i % 3) * 0.28, 0.56, 0.1 + Math.floor(i / 3) * 0.4], [0, 0, 0], [1, 0.3, 1]);
    add(block(0.6, 0.14, 0.36), '#fff3dc', [0, 0.56, -0.6]);
    add(block(0.96, 0.95, 0.1), WOOD, [0, 0.48, -0.9]);
    add(new THREE.CylinderGeometry(0.48, 0.48, 0.1, 20, 1, false, 0, Math.PI), WOOD, [0, 0.95, -0.9], [Math.PI / 2, Math.PI / 2, 0], [1, 1, 0.5]);
  },
  table(add) {
    add(block(1.4, 0.07, 0.86), LIGHT_WOOD, [0, 0.66, 0]);
    add(block(0.5, 0.015, 0.88), OWN, [0, 0.7, 0]);
    for (const x of [-0.6, 0.6]) for (const z of [-0.34, 0.34]) add(block(0.08, 0.64, 0.08), WOOD, [x, 0.32, z]);
    add(tube(0.08, 0.06, 0.16, 12), '#ffffff', [0, 0.78, 0]);
    for (let i = 0; i < 5; i++) add(ball(0.055, 8), ['#ff8fab', '#ffc93c', '#ffffff'][i % 3]!, [Math.sin(i * 1.26) * 0.08, 0.92, Math.cos(i * 1.26) * 0.08]);
    add(tube(0.14, 0.09, 0.03, 14), '#ffffff', [-0.45, 0.71, 0.12]);
    for (const x of [-0.05, 0.05]) add(ball(0.045, 8), '#d99a52', [-0.45 + x, 0.75, 0.12]);
  },
  bookcase(add) {
    add(block(1.36, 1.6, 0.06), DARK_WOOD, [0, 0.82, -0.24]);
    for (const x of [-0.66, 0.66]) add(block(0.07, 1.66, 0.5), OWN, [x, 0.83, 0]);
    for (const y of [0.06, 0.58, 1.1, 1.64]) add(block(1.38, 0.07, 0.5), OWN, [0, y, 0]);
    const spines = ['#e4572e', '#ffc93c', '#4cc9f0', '#5fb548', '#ff8fab', '#8f6fc4', '#ffffff'];
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 8; i++) {
        if ((i + row * 3) % 7 === 6) continue;
        const height = 0.3 + ((i * 5 + row * 3) % 4) * 0.035;
        add(block(0.1, height, 0.28), spines[(i * 3 + row) % 7]!, [-0.52 + i * 0.14, 0.1 + row * 0.52 + height / 2, 0.02], [0, 0, i % 5 === 4 ? 0.12 : 0]);
      }
    add(ball(0.12, 10), '#c98a4b', [0.4, 1.79, 0]);
  },
  toyChest(add) {
    add(block(0.94, 0.42, 0.6), OWN, [0, 0.23, 0]);
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.94, 16, 1, false, 0, Math.PI), OWN_DARK, [0, 0.46, -0.05], [-0.7, 0, Math.PI / 2], [0.7, 1, 1]);
    add(star(0.13), '#ffc93c', [0, 0.27, 0.31]);
    add(ball(0.13, 12), '#e4572e', [-0.25, 0.52, 0.12]);
    add(block(0.17, 0.17, 0.17), '#ffc93c', [0.05, 0.52, 0.16], [0.3, 0.5, 0]);
    add(ball(0.1, 10), '#c98a4b', [0.3, 0.55, 0.13]);
    for (const x of [-0.07, 0.07]) add(ball(0.045, 8), '#c98a4b', [0.3 + x, 0.64, 0.13]);
  },
  floorLamp(add) {
    add(tube(0.17, 0.2, 0.06, 16), DARK_WOOD, [0, 0.03, 0]);
    add(tube(0.03, 0.03, 1.3, 8), DARK_WOOD, [0, 0.7, 0]);
    add(new THREE.CylinderGeometry(0.15, 0.27, 0.32, 18, 1, true), OWN, [0, 1.42, 0]);
  },
  fireplace(add) {
    for (const x of [-0.58, 0.58]) add(block(0.4, 1.1, 0.7), STONE, [x, 0.55, 0]);
    add(block(1.56, 0.34, 0.7), STONE, [0, 1.05, 0]);
    add(block(0.8, 0.9, 0.08), '#3a2c28', [0, 0.45, -0.3]);
    add(block(0.8, 0.06, 0.7), '#5b4a42', [0, 0.03, 0]);
    for (let i = 0; i < 9; i++) add(block(0.2, 0.13, 0.03), ['#a3adb8', '#c6ced7'][i % 2]!, [(i % 2 ? 0.6 : -0.6) + ((i % 3) - 1) * 0.06, 0.12 + i * 0.12, 0.355]);
    add(block(1.66, 0.09, 0.8), OWN, [0, 1.26, 0]);
    for (let i = 0; i < 3; i++) add(pill(0.05, 0.34), DARK_WOOD, [0, 0.11 + (i === 1 ? 0.08 : 0), (i - 1) * 0.1], [0, 0, Math.PI / 2]);
    for (const [x, c] of [[-0.55, '#ff8fab'], [0.5, '#ffc93c']] as const) add(tube(0.05, 0.05, 0.2, 10), c, [x, 1.4, 0]);
  },
  piano(add) {
    add(block(1.6, 1, 0.42), OWN, [0, 0.6, -0.2]);
    add(block(1.66, 0.07, 0.5), OWN_DARK, [0, 1.12, -0.18]);
    add(block(1.6, 0.1, 0.32), OWN, [0, 0.62, 0.12]);
    add(block(1.46, 0.05, 0.22), '#ffffff', [0, 0.69, 0.14]);
    for (let i = 0; i < 13; i++) if (![2, 6, 9].includes(i)) add(block(0.055, 0.04, 0.12), '#2f2f3a', [-0.66 + i * 0.11, 0.725, 0.1]);
    for (const x of [-0.74, 0.74]) add(block(0.09, 0.6, 0.09), OWN_DARK, [x, 0.3, 0.22]);
    add(block(0.5, 0.3, 0.02), '#fff3dc', [0, 0.92, 0.04], [-0.2, 0, 0]);
    for (const x of [-0.12, 0.02, 0.14]) add(ball(0.025, 6), '#2f2f3a', [x, 0.92 + x * 0.3, 0.06]);
  },
  musicPlayer(add) {
    add(block(0.7, 0.42, 0.5), OWN, [0, 0.3, 0]);
    for (const x of [-0.28, 0.28]) for (const z of [-0.18, 0.18]) add(tube(0.03, 0.025, 0.1, 8), DARK_WOOD, [x, 0.05, z]);
    for (const x of [-0.17, 0.17]) add(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 16), '#fff3dc', [x, 0.3, 0.25], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 20), '#2f2f3a', [-0.06, 0.53, 0]);
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.035, 12), '#ffc93c', [-0.06, 0.535, 0]);
    add(tube(0.025, 0.025, 0.3, 8), '#e09f1f', [0.25, 0.65, -0.12]);
    add(new THREE.CylinderGeometry(0.26, 0.05, 0.34, 16, 1, true), '#ffc93c', [0.14, 0.9, 0.02], [0.9, 0, 0.3]);
  },
  fishTank(add) {
    add(block(1.16, 0.42, 0.5), OWN, [0, 0.21, 0]);
    add(block(1.1, 0.62, 0.05), '#6cc9ec', [0, 0.75, -0.21]);
    for (const x of [-0.55, 0.55]) add(block(0.04, 0.66, 0.46), '#bfe9f5', [x, 0.75, 0]);
    add(block(1.14, 0.05, 0.5), OWN_DARK, [0, 1.09, 0]);
    add(block(1.08, 0.07, 0.44), '#f0d9a0', [0, 0.46, 0]);
    for (const [x, h] of [[-0.42, 0.36], [-0.34, 0.24], [0.4, 0.3]] as const) add(cone(0.05, h, 7), LEAF, [x, 0.49 + h / 2, -0.1]);
    add(ball(0.09, 8), STONE, [0.22, 0.53, -0.08]);
    add(ball(0.06, 8), '#ff8fab', [0.1, 0.52, 0.04]);
  },
  teddy(add) {
    const [fur, light] = ['#c98a4b', '#f0d9a0'];
    add(ball(0.26, 14), fur, [0, 0.27, 0], [0, 0, 0], [1, 1.05, 0.9]);
    add(ball(0.17, 12), light, [0, 0.27, 0.11], [0, 0, 0], [1, 1.1, 0.8]);
    add(ball(0.23, 14), fur, [0, 0.67, 0.02]);
    add(ball(0.1, 10), light, [0, 0.62, 0.2], [0, 0, 0], [1.1, 0.85, 0.8]);
    add(ball(0.035, 8), '#3a2a1e', [0, 0.66, 0.28]);
    for (const side of [-1, 1]) {
      add(ball(0.08, 10), fur, [side * 0.17, 0.85, 0]);
      add(ball(0.028, 8), '#3a2a1e', [side * 0.085, 0.73, 0.215]);
      add(pill(0.075, 0.16), fur, [side * 0.28, 0.36, 0.08], [0.5, 0, side * 0.7]);
      add(pill(0.09, 0.14), fur, [side * 0.17, 0.1, 0.22], [Math.PI / 2, 0, side * -0.3]);
      add(ball(0.06, 8), light, [side * 0.2, 0.1, 0.37], [0, 0, 0], [1, 1, 0.5]);
      add(cone(0.07, 0.13, 8), OWN, [side * 0.08, 0.48, 0.2], [0, 0, side * Math.PI / 2]);
    }
  },
  // Pictures hang on the wall half a metre behind their square.
  painting(add) {
    add(block(0.86, 0.68, 0.06), LIGHT_WOOD, [0, 1.62, -0.45]);
    add(block(0.74, 0.56, 0.02), '#aee3f7', [0, 1.62, -0.415]);
    add(ball(0.3, 14), OWN, [-0.12, 1.36, -0.41], [0, 0, 0], [0.8, 0.8, 0.03]);
    add(ball(0.24, 14), OWN_DARK, [0.17, 1.37, -0.405], [0, 0, 0], [0.75, 0.6, 0.03]);
    add(ball(0.07, 10), '#ffc93c', [0.2, 1.77, -0.405], [0, 0, 0], [1, 1, 0.1]);
  },
  clock(add) {
    add(new THREE.CylinderGeometry(0.33, 0.33, 0.07, 24), OWN, [0, 1.7, -0.45], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 24), '#ffffff', [0, 1.7, -0.405], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 12; i++) add(ball(i % 3 ? 0.013 : 0.025, 6), '#5b4636', [Math.sin(i * 0.5236) * 0.22, 1.7 + Math.cos(i * 0.5236) * 0.22, -0.39]);
    add(block(0.03, 0.19, 0.015), '#5b4636', [0, 1.79, -0.385]);
    add(block(0.03, 0.14, 0.015), '#5b4636', [0.055, 1.665, -0.385], [0, 0, 1]);
  },
  roundRug(add) {
    for (const [r, color] of [[1.08, OWN_DARK], [0.86, '#fff3dc'], [0.64, OWN], [0.3, '#fff3dc']] as const) add(new THREE.CylinderGeometry(r, r, 0.012, 32), color, [0, 0.03 - r * 0.02, 0]);
  },
  longRug(add) {
    add(block(2.6, 0.012, 1.3), OWN_DARK, [0, 0.006, 0]);
    add(block(2.3, 0.012, 1.04), '#fff3dc', [0, 0.012, 0]);
    add(block(2.1, 0.012, 0.84), OWN, [0, 0.018, 0]);
    for (const x of [-0.6, 0, 0.6]) add(star(0.2), '#fff3dc', [x, 0.026, 0], [-Math.PI / 2, 0, 0]);
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++) add(block(0.1, 0.01, 0.04), '#fff3dc', [side * 1.34, 0.006, -0.56 + i * 0.14]);
  },
  moonLamp(add) {
    add(tube(0.2, 0.26, 0.12, 16), OWN, [0, 0.06, 0]);
    add(tube(0.04, 0.05, 0.3, 8), OWN_DARK, [0, 0.25, 0]);
    for (let i = 0; i < 3; i++) add(star(0.07), '#ffc93c', [Math.sin(i * 2.1) * 0.22, 0.12, Math.cos(i * 2.1) * 0.22]);
  },
  gnome(add) {
    add(tube(0.12, 0.18, 0.3, 12), '#3a6ea5', [0, 0.17, 0]);
    add(ball(0.13, 12), '#f6cba6', [0, 0.42, 0]);
    add(cone(0.13, 0.26, 12), '#ffffff', [0, 0.28, 0.08], [Math.PI, 0, 0]);
    add(ball(0.04, 8), '#e8a07a', [0, 0.42, 0.14]);
    add(cone(0.16, 0.42, 12), OWN, [0, 0.69, 0]);
    for (const side of [-1, 1]) add(ball(0.018, 6), '#2f2f3a', [side * 0.05, 0.46, 0.12]);
  },
  chalkboard(add) {
    for (const x of [-0.46, 0.46]) for (const side of [-1, 1]) add(block(0.07, 1.3, 0.06), DARK_WOOD, [x, 0.63, side * 0.16], [-side * 0.24, 0, 0]);
    add(block(1.1, 0.8, 0.06), OWN, [0, 0.82, 0.13], [-0.24, 0, 0]);
    add(block(0.96, 0.66, 0.02), '#2f6b52', [0, 0.83, 0.165], [-0.24, 0, 0]);
    add(star(0.13), '#ffffff', [-0.24, 0.84, 0.18], [-0.24, 0, 0]);
    add(ring(0.1, 0.014), '#ffe08a', [0.06, 0.84, 0.18], [-0.24, 0, 0]);
    for (const x of [0.28, 0.36]) add(block(0.03, 0.2, 0.012), '#ff8fab', [x, 0.84, 0.18], [-0.24, 0, 0]);
  },
  globe(add) {
    add(tube(0.2, 0.25, 0.07, 18), DARK_WOOD, [0, 0.035, 0]);
    add(tube(0.035, 0.05, 0.3, 10), DARK_WOOD, [0, 0.2, 0]);
    add(ring(0.33, 0.025, Math.PI * 1.1), OWN, [0, 0.66, 0], [0, 0, -Math.PI / 2 - 0.4]);
    add(ball(0.29, 20), '#4aa8e0', [0, 0.66, 0]);
    for (const [a, b, r] of [[0.2, 0.3, 0.15], [0.9, -0.2, 0.13], [-0.7, 0.1, 0.16], [-0.3, -0.5, 0.1], [2.4, 0.2, 0.17], [3.6, -0.2, 0.14]] as const)
      add(ball(r, 10), LEAF, [Math.sin(a) * Math.cos(b) * 0.2, 0.66 + Math.sin(b) * 0.2, Math.cos(a) * Math.cos(b) * 0.2]);
  },
  schoolBell(add) {
    for (const x of [-0.32, 0.32]) add(block(0.09, 1.25, 0.12), DARK_WOOD, [x, 0.62, 0]);
    add(block(0.84, 0.1, 0.16), DARK_WOOD, [0, 1.25, 0]);
    for (const side of [-1, 1]) add(block(0.6, 0.06, 0.44), OWN, [side * 0.25, 1.41, 0], [0, 0, -side * 0.5]);
    add(tube(0.02, 0.02, 0.14, 6), STONE, [0, 1.15, 0]);
    add(tube(0.1, 0.2, 0.28, 16), '#f3b21a', [0, 0.95, 0]);
    add(dome(0.1), '#f3b21a', [0, 1.08, 0]);
    add(ring(0.2, 0.025), '#d9920f', [0, 0.81, 0], [Math.PI / 2, 0, 0]);
    add(ball(0.055, 8), DARK_WOOD, [0, 0.79, 0]);
  },
  schoolBag(add) {
    add(ball(0.3, 14), OWN, [0, 0.33, 0], [0, 0, 0], [0.95, 1.1, 0.6]);
    add(ball(0.2, 12), OWN_DARK, [0, 0.22, 0.13], [0, 0, 0], [1, 0.75, 0.6]);
    add(ring(0.07, 0.02), OWN_DARK, [0, 0.67, 0]);
    add(block(0.34, 0.03, 0.02), '#ffe08a', [0, 0.41, 0.175]);
    add(star(0.07), '#ffe08a', [0, 0.22, 0.25]);
    for (const x of [-0.14, 0.14]) add(ring(0.17, 0.025, Math.PI), OWN_DARK, [x, 0.33, -0.15], [0, Math.PI / 2, 0]);
  },
  sandcastle(add) {
    const [sand, dark] = ['#f0cf8a', '#dcb469'];
    add(block(1.1, 0.12, 1.1), dark, [0, 0.06, 0]);
    add(block(0.72, 0.42, 0.72), sand, [0, 0.3, 0]);
    add(tube(0.2, 0.24, 0.5, 14), sand, [0, 0.7, 0]);
    add(cone(0.25, 0.28, 14), dark, [0, 1.08, 0]);
    for (const x of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) {
      add(tube(0.15, 0.18, 0.62, 12), sand, [x, 0.37, z]);
      add(cone(0.18, 0.22, 12), dark, [x, 0.79, z]);
    }
    add(block(0.2, 0.26, 0.03), '#b98a4b', [0, 0.24, 0.37]);
    add(tube(0.014, 0.014, 0.42, 6), DARK_WOOD, [0, 1.38, 0]);
    add(block(0.26, 0.15, 0.02), OWN, [0.14, 1.5, 0]);
    for (const x of [-0.18, 0.18]) add(star(0.07), OWN, [x, 0.38, 0.37]);
  },
  dinoStatue(add) {
    const [skin, dark] = ['#6fbf5a', '#4f9a40'];
    add(block(1.5, 0.14, 0.8), STONE, [0, 0.07, 0]);
    add(block(1.52, 0.04, 0.82), OWN, [0, 0.15, 0]);
    add(ball(0.32, 14), skin, [-0.05, 0.62, 0], [0, 0, 0], [1.3, 0.9, 0.85]);
    for (const x of [-0.27, 0.17]) for (const z of [-0.15, 0.15]) add(tube(0.075, 0.085, 0.34, 9), dark, [x, 0.32, z]);
    add(pill(0.1, 0.5), skin, [0.42, 0.94, 0], [0, 0, -0.45]);
    add(ball(0.15, 12), skin, [0.6, 1.27, 0], [0, 0, 0], [1.3, 0.9, 0.9]);
    add(cone(0.15, 0.6, 10), skin, [-0.62, 0.6, 0], [0, 0, 1.35]);
    for (const side of [-1, 1]) add(ball(0.026, 6), '#2f2f3a', [0.66, 1.31, side * 0.12]);
    for (let i = 0; i < 5; i++) add(cone(0.07, 0.14, 6), OWN, [-0.34 + i * 0.13, 0.93 - Math.abs(i - 2) * 0.03, 0]);
  },
  feeder(add) {
    add(block(1.1, 0.22, 0.6), WOOD, [0, 0.3, 0.04]);
    add(block(1, 0.05, 0.5), '#f0c850', [0, 0.42, 0.04]);
    for (let i = 0; i < 9; i++) add(ball(0.05, 6), ['#f58220', '#e63946', '#e8b93c'][i % 3]!, [-0.42 + i * 0.105, 0.47, 0.04 + (i % 3) * 0.12 - 0.12]);
    for (const x of [-0.5, 0.5]) for (const z of [-0.2, 0.28]) add(block(0.09, 0.3, 0.09), DARK_WOOD, [x, 0.15, z]);
    for (const x of [-0.5, 0.5]) add(block(0.08, 1.15, 0.08), DARK_WOOD, [x, 0.75, -0.2]);
    add(block(0.62, 0.42, 0.34), LIGHT_WOOD, [0, 0.95, -0.12]);
    add(block(0.3, 0.2, 0.2), LIGHT_WOOD, [0, 0.68, -0.05], [0.4, 0, 0]);
    for (const side of [-1, 1]) add(block(0.8, 0.07, 0.86), OWN, [side * 0.32, 1.4, -0.05], [0, 0, -side * 0.5]);
    add(ball(0.09, 10), '#ff8fab', [0, 0.98, 0.06], [0, 0, 0], [1.1, 1, 0.3]);
  },
  collectCart(add) {
    add(block(1.1, 0.36, 0.72), OWN, [0, 0.55, 0]);
    add(block(1.16, 0.06, 0.8), OWN_DARK, [0, 0.74, 0]);
    for (const z of [-0.42, 0.42]) for (const x of [-0.32, 0.32]) {
      add(ring(0.23, 0.045), DARK_WOOD, [x, 0.27, z]);
      add(ball(0.06, 8), '#ffc93c', [x, 0.27, z]);
      for (let i = 0; i < 2; i++) add(block(0.42, 0.04, 0.03), DARK_WOOD, [x, 0.27, z], [0, 0, i * 1.57]);
    }
    for (const z of [-0.24, 0.24]) add(pill(0.035, 0.42), DARK_WOOD, [0.66, 0.84, z], [0, 0, -0.9]);
    add(pill(0.04, 0.5), DARK_WOOD, [0.83, 0.98, 0], [Math.PI / 2, 0, 0]);
    for (const [x, z, r, c] of [[-0.3, -0.12, 0.2, '#f7821b'], [0.05, 0.1, 0.17, '#e23b2e'], [0.32, -0.12, 0.16, '#58ad4b'], [-0.12, 0.2, 0.13, '#ffd02e'], [0.1, -0.2, 0.15, '#f58220']] as const) add(ball(r, 10), c, [x, 0.84, z]);
  },
  birdhouse(add) {
    add(tube(0.045, 0.06, 1.2, 8), DARK_WOOD, [0, 0.6, 0]);
    add(block(0.38, 0.4, 0.34), LIGHT_WOOD, [0, 1.36, 0]);
    for (const side of [-1, 1]) add(block(0.38, 0.05, 0.48), OWN, [side * 0.13, 1.64, 0], [0, 0, -side * 0.75]);
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 14), '#5b3a22', [0, 1.4, 0.17], [Math.PI / 2, 0, 0]);
    add(tube(0.014, 0.014, 0.14, 6), DARK_WOOD, [0, 1.26, 0.22], [Math.PI / 2, 0, 0]);
    add(ball(0.085, 10), '#4cc9f0', [0.02, 1.35, 0.27]);
    add(ball(0.06, 10), '#4cc9f0', [0.02, 1.45, 0.3]);
    add(cone(0.02, 0.06, 6), '#ffc93c', [0.02, 1.45, 0.38], [Math.PI / 2, 0, 0]);
  },
  logBench(add) {
    for (const x of [-0.45, 0.45]) add(tube(0.15, 0.17, 0.3, 10), DARK_WOOD, [x, 0.15, 0]);
    add(new THREE.CylinderGeometry(0.2, 0.2, 1.5, 14, 1, false, 0, Math.PI), WOOD, [0, 0.4, 0], [0, 0, Math.PI / 2], [0.5, 1, 1]);
    add(block(1.5, 0.04, 0.4), LIGHT_WOOD, [0, 0.4, 0]);
    add(tube(0.1, 0.1, 1.5, 10), WOOD, [0, 0.72, -0.24], [0, 0, Math.PI / 2]);
    for (const x of [-0.75, 0.75]) add(tube(0.08, 0.08, 0.02, 10), '#e5bd86', [x, 0.72, -0.24], [0, 0, Math.PI / 2]);
    for (const x of [-0.5, 0.5]) add(tube(0.05, 0.05, 0.42, 8), DARK_WOOD, [x, 0.55, -0.23]);
    add(block(0.5, 0.05, 0.34), OWN, [-0.38, 0.43, 0.02]);
    for (let i = 0; i < 3; i++) add(ball(0.06, 7), LEAF, [0.5 + i * 0.07, 0.8, -0.2]);
  },
  gemLamp(add) {
    for (let i = 0; i < 6; i++) add(ball(0.13, 8), i % 2 ? STONE : '#8d97a3', [Math.sin(i * 1.05) * 0.18, 0.08, Math.cos(i * 1.05) * 0.18]);
    for (const [x, z, lean] of [[-0.17, 0.03, 0.4], [0.17, -0.03, -0.4], [0.04, 0.17, 0]] as const) add(jewel(0.13), OWN_DARK, [x, 0.34, z], [z ? 0.3 : 0, 0, lean], [0.7, 1.9, 0.7]);
  },
  windmill(add) {
    add(tube(0.24, 0.38, 1.15, 12), '#fff3dc', [0, 0.57, 0]);
    add(cone(0.31, 0.36, 12), OWN, [0, 1.32, 0]);
    add(block(0.2, 0.34, 0.04), DARK_WOOD, [0, 0.18, 0.36], [-0.12, 0, 0]);
    add(ball(0.07, 8), '#9fd8ee', [0, 0.68, 0.29], [0, 0, 0], [1, 1, 0.3]);
    add(tube(0.03, 0.03, 0.2, 8), DARK_WOOD, [0, 1.1, 0.31], [Math.PI / 2, 0, 0]);
  },
  well(add) {
    add(new THREE.CylinderGeometry(0.52, 0.56, 0.55, 18, 1, true), STONE, [0, 0.27, 0]);
    add(ring(0.5, 0.075), '#8d97a3', [0, 0.55, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.47, 0.47, 0.02, 18), WATER, [0, 0.42, 0]);
    for (let i = 0; i < 12; i++) add(block(0.2, 0.1, 0.05), i % 2 ? '#c6ced7' : '#a3adb8', [Math.sin(i * 0.524) * 0.54, 0.14 + (i % 3) * 0.14, Math.cos(i * 0.524) * 0.54], [0, i * 0.524, 0]);
    for (const x of [-0.5, 0.5]) add(tube(0.045, 0.05, 1.1, 8), DARK_WOOD, [x, 1, 0]);
    add(tube(0.05, 0.05, 1, 10), WOOD, [0, 1.2, 0], [0, 0, Math.PI / 2]);
    add(tube(0.012, 0.012, 0.36, 5), '#e8dcc4', [0.05, 1, 0]);
    add(tube(0.12, 0.09, 0.18, 12), WOOD, [0.05, 0.76, 0]);
    for (const side of [-1, 1]) add(block(1.24, 0.06, 0.52), OWN, [0, 1.63, side * 0.2], [side * 0.65, 0, 0]);
  },
  playhouse(add) {
    add(block(1.6, 1.15, 1.3), LIGHT_WOOD, [0, 0.6, -0.1]);
    for (let i = 0; i < 4; i++) add(block(1.62, 0.03, 1.32), WOOD, [0, 0.25 + i * 0.27, -0.1]);
    for (const side of [-1, 1]) add(block(1.24, 0.08, 1.7), OWN, [side * 0.5, 1.5, -0.05], [0, 0, -side * 0.7]);
    add(block(1, 0.5, 1.26), LIGHT_WOOD, [0, 1.3, -0.1], [0, 0, 0], [0.8, 0.9, 1]);
    add(block(0.52, 0.72, 0.06), DARK_WOOD, [-0.35, 0.4, 0.56]);
    add(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 16), DARK_WOOD, [-0.35, 0.76, 0.56], [Math.PI / 2, 0, 0]);
    add(ball(0.035, 8), '#ffc93c', [-0.18, 0.45, 0.61]);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 18), '#fff3dc', [0.4, 0.75, 0.56], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 18), '#9fd8ee', [0.4, 0.75, 0.57], [Math.PI / 2, 0, 0]);
    add(star(0.14), '#ffc93c', [0, 1.45, 0.58]);
    add(tube(0.02, 0.02, 0.5, 6), DARK_WOOD, [0, 2.1, -0.1]);
    add(block(0.32, 0.2, 0.02), OWN_DARK, [0.17, 2.24, -0.1]);
  },
  bigEgg(add) {
    add(tube(0.36, 0.42, 0.14, 18), LEAF, [0, 0.07, 0]);
    add(ball(0.4, 18), OWN, [0, 0.62, 0], [0, 0, 0], [1, 1.32, 1]);
    for (const [y, r] of [[0.46, 0.38], [0.8, 0.37]] as const) add(ring(r, 0.035), '#ffffff', [0, y, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 9; i++) add(ball(0.055, 8), '#ffc93c', [Math.sin(i * 0.698) * 0.4, 0.63, Math.cos(i * 0.698) * 0.4]);
  },
  partyRocket(add) {
    add(tube(0.3, 0.34, 0.12, 16), STONE, [0, 0.06, 0]);
    add(tube(0.2, 0.2, 0.85, 16), OWN, [0, 0.72, 0]);
    for (const y of [0.42, 1.02]) add(tube(0.205, 0.205, 0.08, 16), '#ffffff', [0, y, 0]);
    add(cone(0.26, 0.42, 16), OWN_DARK, [0, 1.35, 0]);
    add(ball(0.05, 8), '#ffc93c', [0, 1.58, 0]);
    for (let i = 0; i < 3; i++) add(block(0.03, 0.34, 0.2), OWN_DARK, [Math.sin(i * 2.094) * 0.26, 0.32, Math.cos(i * 2.094) * 0.26], [0, i * 2.094, 0]);
    add(star(0.13), '#ffc93c', [0, 0.72, 0.2]);
  },
  soupPot(add) {
    for (let i = 0; i < 3; i++) add(pill(0.06, 0.7), DARK_WOOD, [0, 0.08, 0], [Math.PI / 2, 0, i * 1.05]);
    add(dome(0.46), '#5c6b7a', [0, 0.62, 0], [Math.PI, 0, 0]);
    add(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 18, 1, true), '#5c6b7a', [0, 0.7, 0]);
    add(ring(0.46, 0.045), OWN, [0, 0.78, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.43, 0.43, 0.02, 18), '#f0913a', [0, 0.75, 0]);
    for (const [x, z, color] of [[0.15, 0.1, '#e4402e'], [-0.17, 0.05, '#7bc950'], [0.02, -0.2, '#ffd02e']] as const) add(ball(0.07, 8), color, [x, 0.77, z]);
    add(tube(0.022, 0.022, 0.6, 7), WOOD, [0.24, 0.98, -0.12], [0.3, 0, -0.45]);
  },
  lightTree(add) {
    add(tube(0.26, 0.2, 0.22, 14), OWN, [0, 0.11, 0]);
    for (const [r, height, y] of [[0.56, 0.75, 0.62], [0.44, 0.65, 1.04], [0.3, 0.55, 1.42]] as const) add(cone(r, height, 16), '#2f8f57', [0, y, 0]);
    add(star(0.15), '#ffc93c', [0, 1.78, 0]);
    for (let i = 0; i < 7; i++) add(ball(0.055, 8), OWN, [Math.sin(i * 2.4) * (0.47 - i * 0.045), 0.42 + i * 0.16, Math.cos(i * 2.4) * (0.47 - i * 0.045)]);
  },
  goldenFish(add) {
    const [gold, deep] = ['#f3b21a', '#d9920f'];
    add(tube(0.36, 0.42, 0.24, 20), STONE, [0, 0.12, 0]);
    add(tube(0.38, 0.38, 0.05, 20), OWN, [0, 0.25, 0]);
    for (const side of [-1, 1]) add(ball(0.16, 10), '#9fe0ff', [side * 0.17, 0.32, 0.03], [0, 0, 0], [1.1, 0.6, 1]);
    add(ball(0.3, 16), gold, [0, 0.78, 0], [0, 0, 0.55], [1.35, 1, 0.6]);
    add(cone(0.24, 0.32, 10), deep, [0.4, 1.1, 0], [0, 0, 2.3], [1, 1, 0.35]);
    add(cone(0.14, 0.26, 8), deep, [-0.12, 1.08, 0], [0, 0, 0.5], [1, 1, 0.3]);
    for (const side of [-1, 1]) {
      add(ball(0.05, 8), '#5b3a22', [-0.24, 0.72, side * 0.14]);
      add(ball(0.1, 8), deep, [0.02, 0.7, side * 0.18], [0, 0, 0.5], [1.3, 0.6, 0.3]);
    }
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
const LIGHTS: Partial<Record<DecoKind, { points: Triple[]; reach: number; size?: number }>> = {
  floorLamp: { points: [[0, 1.4, 0]], reach: 3, size: 1.5 },
  moonLamp: { points: [[0, 0.68, 0]], reach: 3.2, size: 4 },
  fireplace: { points: [], reach: 3 },
  lantern: { points: [[0, 1.03, 0]], reach: 2.6 },
  stringLights: { points: [-1, -0.67, -0.33, 0, 0.33, 0.67, 1].map((x): Triple => [x, 1.38 + (x / 1.33) ** 2 * 0.42, 0]), reach: 2.8 },
  campfire: { points: [], reach: 3 },
  gemLamp: { points: [], reach: 3 },
  lightTree: { points: [0, 1, 2, 3, 4].map((i): Triple => [Math.sin(i * 1.9 - 1) * (0.44 - i * 0.05), 0.5 + i * 0.22, Math.cos(i * 1.9 - 1) * (0.44 - i * 0.05)]), reach: 3, size: 0.8 },
};
/** Whether a piece gives light: switches decide for some, and dusk for the rest. Indoors they are always welcome. */
export const shines = (deco: Decoration, lamps: boolean): boolean => !!LIGHTS[deco.kind] && !deco.off && (DECORATIONS[deco.kind].use === 'switch' || lamps || isIndoors(deco.gx));
const DROPS = 16;
const FISH = 3;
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
  const batched = 'vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );';
  if (![usual, batched].every((line) => THREE.ShaderChunk.color_vertex.includes(line))) throw new Error('three.js colours its instances in another way now');
  material.onBeforeCompile = (shader) => {
    const chunk = THREE.ShaderChunk.color_vertex.replace(usual, 'vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, own );').replace(batched, 'vColor.rgb *= mix( vec3( 1.0 ), getBatchingColor( getIndirectIndex( gl_DrawID ) ).rgb, own );');
    shader.vertexShader = `attribute float own;\n${shader.vertexShader.replace('#include <color_vertex>', chunk)}`;
  };
  return material;
}

/** Everything the children place to make the village their own. */
export class DecorationView {
  readonly group = new THREE.Group();
  /** Every placed piece, drawn in one go. */
  private readonly pieces: THREE.BatchedMesh;
  private readonly shapes = new Map<DecoKind, number>();
  /** See-through pieces show where the next one goes. */
  private readonly ghosts = new Map<DecoKind, THREE.InstancedMesh>();
  private readonly seats: THREE.InstancedMesh;
  private readonly flames: THREE.InstancedMesh;
  private readonly drops: THREE.InstancedMesh;
  private readonly bulbs: THREE.InstancedMesh;
  private readonly fish: THREE.InstancedMesh;
  private readonly sails: THREE.InstancedMesh;
  private readonly gems: THREE.InstancedMesh;
  private readonly glow: THREE.InstancedMesh;
  /** Light on the ground ends where the floor of the house ends: left, right and front. */
  private readonly edges = [new THREE.Plane(new THREE.Vector3(1, 0, 0)), new THREE.Plane(new THREE.Vector3(-1, 0, 0)), new THREE.Plane(new THREE.Vector3(0, 0, -1))];
  private readonly bulbColors = { on: new THREE.Color('#ffe08a'), off: new THREE.Color('#fff6df') };
  private readonly colors = DECO_COLORS.map((color) => new THREE.Color(color));
  private readonly gemColor = new THREE.Color();
  private readonly at = new THREE.Object3D();
  private readonly turned = new THREE.Vector3();

  constructor() {
    const shapes = new Map(DECO_KINDS.map((kind) => [kind, build(kind)]));
    const sum = (count: (shape: THREE.BufferGeometry) => number) => [...shapes.values()].reduce((total, shape) => total + count(shape), 0);
    this.pieces = new THREE.BatchedMesh(MAX_DECORATIONS, sum((shape) => shape.getAttribute('position').count), sum((shape) => shape.index!.count), ownPaint());
    this.pieces.castShadow = true;
    this.pieces.sortObjects = false;
    const see = ownPaint({ transparent: true, opacity: 0.5, depthWrite: false });
    for (const kind of DECO_KINDS) {
      const geometry = shapes.get(kind)!;
      this.shapes.set(kind, this.pieces.addGeometry(geometry));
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
    const fish = new Shaper<'f'>().add('f', ball(0.075, 10), '#f58220', { size: [1.4, 1, 0.6] }).add('f', cone(0.06, 0.1, 6), '#ffc93c', { at: [-0.13, 0, 0], turn: [0, 0, -Math.PI / 2], size: [1, 1, 0.4] });
    for (const side of [-1, 1]) fish.add('f', ball(0.014, 6), '#2f2f3a', { at: [0.06, 0.02, side * 0.04] });
    this.fish = instanced(fish.geometry('f'), plain(), MAX_DECORATIONS * FISH);
    const sails = new Shaper<'s'>().add('s', ball(0.06, 8), '#e4572e', { at: [0, 0, 0.03] });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      sails.add('s', block(0.04, 0.68, 0.025), DARK_WOOD, { at: [Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0], turn: [0, 0, -a] });
      sails.add('s', block(0.17, 0.5, 0.012), '#ffffff', { at: [Math.sin(a) * 0.43 + Math.cos(a) * 0.09, Math.cos(a) * 0.43 - Math.sin(a) * 0.09, 0.01], turn: [0, 0, -a] });
    }
    this.sails = instanced(sails.geometry('s'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), MAX_DECORATIONS, false);
    this.gems = instanced(jewel(0.2), new THREE.MeshBasicMaterial(), MAX_DECORATIONS, false);
    this.bulbs = instanced(ball(0.08, 8), new THREE.MeshBasicMaterial(), MAX_DECORATIONS * 7);
    this.glow = instanced(glowPools([[0, 0, 1]]), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, clippingPlanes: this.edges }), MAX_DECORATIONS);
    for (const mesh of [this.flames, this.drops, this.bulbs, this.glow, this.fish]) mesh.castShadow = false;
    for (let i = 0; i < MAX_DECORATIONS; i++) this.pieces.setVisibleAt(this.pieces.addInstance(0), false);
    this.group.add(this.pieces, ...this.all());
  }

  private all(): THREE.InstancedMesh[] {
    return [...this.ghosts.values(), this.seats, this.flames, this.drops, this.bulbs, this.glow, this.fish, this.sails, this.gems];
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
    this.pieces.visible = world.decorations.length > 0;
    for (let i = 0; i < MAX_DECORATIONS; i++) this.pieces.setVisibleAt(i, i < world.decorations.length);
    for (const [i, deco] of world.decorations.entries()) {
      const turn = (deco.turn * Math.PI) / 2;
      this.pieces.setGeometryIdAt(i, this.shapes.get(deco.kind)!);
      this.pieces.setColorAt(i, this.colors[deco.color]!);
      this.at.position.set(deco.gx, 0, deco.gz);
      this.at.rotation.set(0, turn, 0, 'YXZ');
      this.at.scale.setScalar(1);
      this.at.updateMatrix();
      this.pieces.setMatrixAt(i, this.at.matrix);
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
  keepLightWithin(x0: number, x1: number, front: number): void {
    [-x0, x1, front].forEach((constant, i) => (this.edges[i]!.constant = constant));
  }

  private lively(deco: Decoration, turn: number, time: number, lamps: boolean, used: boolean): void {
    const { id, kind, gx, gz } = deco;
    if (kind === 'swing') this.put(this.seats, gx, SWING_TOP, gz, turn, used ? swingAngle(time) : Math.sin(time + id) * 0.04);
    if (kind === 'windmill') {
      this.at.position.set(gx + Math.sin(turn) * 0.42, 1.1, gz + Math.cos(turn) * 0.42);
      this.at.rotation.set(0, turn, time * 0.9 + id, 'YXZ');
      this.at.scale.setScalar(1);
      this.at.updateMatrix();
      this.sails.setMatrixAt(this.sails.count++, this.at.matrix);
    }
    if (kind === 'gemLamp') {
      this.gems.setColorAt(this.gems.count, shines(deco, lamps) ? this.gemColor.copy(this.colors[deco.color]!).lerp(this.bulbColors.off, 0.35) : this.colors[deco.color]!);
      this.put(this.gems, gx, 0.72 + Math.sin(time * 1.6 + id) * 0.03, gz, time * 0.5 + id, 0, [0.85, 2, 0.85]);
    }
    if (kind === 'campfire') this.put(this.flames, gx, 0.05, gz, time * 0.7 + id, 0, [1, 0.9 + Math.sin(time * 7 + id) * 0.12 + Math.sin(time * 11) * 0.06, 1]);
    if (kind === 'fountain')
      for (let i = 0; i < DROPS; i++) {
        const age = (time * 0.8 + i / DROPS) % 1;
        const a = i * 2.4;
        const out = 0.1 + age * 0.68;
        this.put(this.drops, gx + Math.sin(a) * out, 1.3 + age * 1.5 - age * age * 2.4, gz + Math.cos(a) * out);
      }
    if (kind === 'fireplace' && !deco.off) this.put(this.flames, gx, 0.1, gz, turn, 0, [1.25, 0.95 + Math.sin(time * 7 + id) * 0.12 + Math.sin(time * 11) * 0.06, 0.8]);
    if (kind === 'fishTank')
      for (let i = 0; i < FISH; i++) {
        const phase = time * (0.5 + i * 0.13) + id + i * 2.1;
        const { x, y, z } = this.turned.set(Math.sin(phase) * 0.36, 0.64 + i * 0.13 + Math.sin(phase * 2.3) * 0.03, 0.02 + i * 0.05).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
        this.put(this.fish, gx + x, y, gz + z, turn + (Math.cos(phase) > 0 ? 0 : Math.PI));
      }
    const light = LIGHTS[kind];
    if (!light) return;
    const on = shines(deco, lamps);
    const size = light.size ?? 1;
    for (const point of light.points) {
      const { x, y, z } = this.turned.set(...point).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
      this.bulbs.setColorAt(this.bulbs.count, on ? this.bulbColors.on : this.bulbColors.off);
      this.put(this.bulbs, gx + x, y, gz + z, 0, 0, [size, size, size]);
    }
    if (on) this.put(this.glow, gx, 0, gz, 0, 0, [light.reach, 1, light.reach]);
  }
}

export const seatHeight = (kind: DecoKind, spot: number): number => DECORATIONS[kind].seats?.[spot]?.height ?? 0;
