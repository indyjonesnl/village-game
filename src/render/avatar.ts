import * as THREE from 'three';
import { BOTTOMS, COLORS, EXTRAS, FACES, HAIRS, HATS, OWN_COLORS, SHOES, SKINS, TOPS, VILLAGER_LOOKS } from '../data/avatars';
import type { Avatar } from '../sim/types';
import { emblemShape } from './emblems';
import { ball, block, cone, dome, jewel, paint, pill, ring, Shaper, star, type Triple, tube } from './shaper';

export const POSES = ['idle', 'walk', 'hop', 'wave', 'plant', 'water', 'harvest', 'sleep', 'cheer', 'sit', 'fish', 'swing', 'swim', 'float'] as const;
export type Pose = (typeof POSES)[number];
export const JOINTS = ['torso', 'head', 'armL', 'armR', 'legL', 'legR'] as const;
type Joint = (typeof JOINTS)[number] | 'can' | 'rod';

export type Tool = 'net' | 'pickaxe' | 'hammer';
export interface AvatarModel {
  root: THREE.Group;
  setPose(pose: Pose, seconds: number): void;
  /** Puts a tool in the right hand, or all of them away. */
  showTool(tool: Tool | null): void;
  dispose(): void;
}

export const HIP = 0.42;
const NECK = 0.42;
const HEAD_Y = 0.27;
const HEAD_R = 0.31;
const DARK = '#2b2b33';
const WHITE = '#ffffff';
const GOLD = '#ffc93c';

const pickColor = (index: number) => COLORS[index % COLORS.length]!;

function addFace(s: Shaper<Joint>, face: number, skin: string) {
  const front = HEAD_R - 0.015;
  const eye = (x: number, size: Triple) => s.add('head', ball(0.036, 10), DARK, { at: [x, HEAD_Y + 0.02, front - 0.02], size });
  const both = (put: (x: number) => void) => [-0.11, 0.11].forEach(put);
  const arc = (x: number, y: number, r: number, turn: number, z = front) =>
    s.add('head', ring(r, 0.011, Math.PI), DARK, { at: [x, y, z], turn: [0, 0, turn] });
  if (face === 1) both((x) => arc(x, HEAD_Y + 0.01, 0.035, 0, front - 0.01));
  else if (face === 2) both((x) => arc(x, HEAD_Y + 0.03, 0.035, Math.PI, front - 0.01));
  else both((x) => eye(x, face === 3 ? [1.25, 1.5, 0.6] : [1, 1.35, 0.6]));
  if (face === 0 || face === 3 || face === 5)
    both((x) => s.add('head', ball(0.012, 6), WHITE, { at: [x + 0.012, HEAD_Y + 0.045, front + 0.004] }));
  if (face === 3)
    both((x) => s.add('head', block(0.05, 0.012, 0.012), DARK, { at: [x * 1.38, HEAD_Y + 0.06, front - 0.03], turn: [0, 0, Math.sign(x) * 0.6] }));
  if (face === 5) s.add('head', dome(0.055), '#b3423a', { at: [0, HEAD_Y - 0.075, front - 0.012], turn: [Math.PI, 0, 0], size: [1, 1, 0.35] });
  else arc(0, HEAD_Y - 0.07, face === 4 ? 0.06 : 0.045, Math.PI);
  if (face === 4)
    for (const [x, y] of [[-0.17, -0.03], [-0.13, -0.05], [0.13, -0.05], [0.17, -0.03]] as const)
      s.add('head', ball(0.011, 6), '#a8643c', { at: [x, HEAD_Y + y, front - 0.045] });
  else both((x) => s.add('head', ball(0.035, 8), '#ff9d8a', { at: [x * 1.55, HEAD_Y - 0.05, front - 0.065], size: [1, 0.7, 0.4] }));
  s.add('head', ball(0.022, 8), new THREE.Color(skin).multiplyScalar(0.92).getStyle(), { at: [0, HEAD_Y - 0.02, HEAD_R] });
}

/** Hair above the hat line is left out under a hat. */
function addHair(s: Shaper<Joint>, hair: number, color: string, underHat: boolean) {
  const cap = { at: [0, HEAD_Y + 0.015, -0.02] as Triple, turn: [-0.35, 0, 0] as Triple };
  s.add('head', dome(HEAD_R + 0.02, 0.52), color, cap);
  if (hair === 1) {
    s.add('head', ball(HEAD_R + 0.03, 18), color, { at: [0, HEAD_Y - 0.05, -0.085], size: [1.1, 0.98, 0.85] });
    if (!underHat) s.add('head', dome(HEAD_R + 0.04, 0.35), color, cap);
  }
  if (hair === 2) {
    s.add('head', ring(0.05, 0.02), GOLD, { at: [0, HEAD_Y + 0.08, -HEAD_R - 0.01] });
    s.add('head', pill(0.075, 0.2), color, { at: [0, HEAD_Y - 0.07, -HEAD_R - 0.09], turn: [0.35, 0, 0] });
  }
  if (hair === 3)
    for (const side of [-1, 1]) {
      s.add('head', ball(0.03, 8), GOLD, { at: [side * (HEAD_R + 0.01), HEAD_Y, -0.05] });
      s.add('head', ball(0.1, 12), color, { at: [side * (HEAD_R + 0.08), HEAD_Y - 0.08, -0.05], size: [0.85, 1.3, 0.85] });
    }
  if (hair === 4) {
    const curls: Triple[] = [[-0.27, 0, -0.08], [0.27, 0, -0.08], [-0.2, -0.05, -0.2], [0.2, -0.05, -0.2], [0, -0.05, -0.27],
      [-0.11, -0.13, -0.22], [0.11, -0.13, -0.22]];
    if (!underHat)
      curls.push([0, 0.27, 0.06], [-0.16, 0.24, 0.08], [0.16, 0.24, 0.08], [-0.25, 0.13, 0.02], [0.25, 0.13, 0.02],
        [-0.12, 0.27, -0.1], [0.12, 0.27, -0.1], [-0.2, 0.14, -0.18], [0.2, 0.14, -0.18], [0, 0.17, -0.24], [-0.11, 0.05, -0.27], [0.11, 0.05, -0.27]);
    for (const [x, y, z] of curls) s.add('head', ball(0.115, 10), color, { at: [x, HEAD_Y + y, z] });
  }
  if (hair === 5 && !underHat)
    for (const [x, z, lean] of [[0, 0.12, 0.5], [-0.14, 0.05, 0.3], [0.14, 0.05, 0.3], [0, -0.05, -0.1], [-0.14, -0.12, -0.5], [0.14, -0.12, -0.5]] as const)
      s.add('head', cone(0.09, 0.22, 8), color, { at: [x, HEAD_Y + 0.33 - Math.abs(x) * 0.4, z], turn: [lean, 0, -x * 3] });
}

function addHat(s: Shaper<Joint>, hat: NonNullable<Avatar['hat']>, color: string) {
  const y = HEAD_Y + 0.12;
  const put = (shape: THREE.BufferGeometry, c: string, at: Triple, turn: Triple = [0, 0, 0], size: Triple | number = 1) =>
    s.add('head', shape, c, { at, turn, size });
  const cap = (c: string) => {
    put(dome(HEAD_R + 0.04), c, [0, y - 0.02, -0.02], [-0.12, 0, 0]);
    put(tube(0.2, 0.2, 0.025), c, [0, y + 0.02, 0.27], [0.05, 0, 0], [1, 1, 0.8]);
  };
  switch (typeof hat === 'number' ? hat % HATS : hat) {
    case 0:
      cap(color);
      put(ball(0.03, 8), WHITE, [0, y + 0.3, -0.01]);
      break;
    case 1:
      put(tube(0.52, 0.55, 0.03, 20), '#e8c570', [0, y - 0.01, 0]);
      put(dome(0.3), '#f0d080', [0, y, 0], [0, 0, 0], [1, 0.85, 1]);
      put(ring(0.3, 0.025), color, [0, y + 0.03, 0], [Math.PI / 2, 0, 0]);
      break;
    case 2:
      put(dome(HEAD_R + 0.05), color, [0, y - 0.05, -0.01], [0, 0, 0], [1, 1.1, 1]);
      put(ring(HEAD_R + 0.03, 0.05), WHITE, [0, y - 0.04, -0.01], [Math.PI / 2, 0, 0]);
      put(ball(0.08, 10), WHITE, [0, y + 0.36, -0.01]);
      break;
    case 3:
      put(ring(HEAD_R - 0.01, 0.025), '#5aa845', [0, y + 0.03, 0], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        put(ball(0.055, 8), [color, WHITE, '#ff8fab'][i % 3]!, [Math.sin(a) * 0.3, y + 0.05, Math.cos(a) * 0.3]);
      }
      break;
    case 4:
      put(ring(HEAD_R + 0.02, 0.02, Math.PI), color, [0, HEAD_Y, 0]);
      for (const side of [-1, 1]) {
        put(pill(0.06, 0.24), WHITE, [side * 0.12, y + 0.36, 0], [0, 0, -side * 0.15], [1, 1, 0.6]);
        put(pill(0.03, 0.2), '#ffb3c6', [side * 0.12, y + 0.36, 0.028], [0, 0, -side * 0.15], [1, 1, 0.5]);
      }
      break;
    case 5:
      put(tube(0.44, 0.46, 0.03, 18), color, [0, y, 0]);
      put(cone(0.3, 0.6), color, [0, y + 0.3, -0.03], [-0.12, 0, 0]);
      put(ring(0.28, 0.025), GOLD, [0, y + 0.04, 0], [Math.PI / 2, 0, 0]);
      break;
    case 'goldenCrown':
      put(new THREE.CylinderGeometry(0.27, 0.25, 0.12, 16), GOLD, [0, y + 0.13, 0]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        put(cone(0.07, 0.14, 8), GOLD, [Math.sin(a) * 0.22, y + 0.25, Math.cos(a) * 0.22]);
        put(ball(0.028, 8), ['#e4572e', '#4cc9f0'][i % 2]!, [Math.sin(a) * 0.265, y + 0.13, Math.cos(a) * 0.265]);
      }
      break;
    case 'sprinklerCap':
      cap('#4cc9f0');
      put(tube(0.025, 0.035, 0.14, 8), '#8d99ae', [0, y + 0.33, -0.01]);
      put(pill(0.025, 0.24), '#8d99ae', [0, y + 0.41, -0.01], [0, 0, Math.PI / 2]);
      for (const side of [-1, 1]) put(ball(0.045, 8), '#bdeafc', [side * 0.16, y + 0.45, -0.01]);
      break;
    case 'rainbowHat':
      ['#e4572e', '#f3a712', '#ffd93d', '#7bc950', '#4cc9f0', '#7b5ea7'].forEach((color, i) => put(ring(0.34 - i * 0.032, 0.018, Math.PI), color, [0, y + 0.02, 0]));
      for (const side of [-1, 1]) for (const x of [0.2, 0.3]) put(ball(0.075, 8), WHITE, [side * x, y + 0.05, 0]);
      break;
    case 'butterflyHat':
      put(ring(0.27, 0.025), '#7bc950', [0, y + 0.03, 0], [Math.PI / 2, 0, 0]);
      for (const side of [-1, 1]) {
        put(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 16), '#4cc9f0', [side * 0.12, y + 0.3, 0.05], [1.2, 0, side * 0.5]);
        put(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16), '#ff8fab', [side * 0.1, y + 0.18, 0.09], [1.2, 0, side * 0.5]);
        put(ball(0.03, 6), GOLD, [side * 0.14, y + 0.31, 0.08]);
      }
      put(pill(0.025, 0.16), '#2f2f3a', [0, y + 0.23, 0.08], [0.3, 0, 0]);
      break;
    case 'sailorHat':
      put(new THREE.CylinderGeometry(0.36, 0.31, 0.12, 20), WHITE, [0, y + 0.06, 0]);
      put(dome(0.29), WHITE, [0, y + 0.1, 0], [0, 0, 0], [1, 0.7, 1]);
      put(ring(0.315, 0.022), '#3a6ea5', [0, y + 0.01, 0], [Math.PI / 2, 0, 0]);
      put(ring(0.05, 0.014), '#3a6ea5', [0, y + 0.1, 0.36]);
      for (const side of [-1, 1]) put(pill(0.022, 0.2), '#3a6ea5', [side * 0.05, y - 0.08, -0.33], [0.2, 0, side * 0.3]);
      break;
    case 'fishHat':
      put(dome(HEAD_R + 0.06), '#f58220', [0, y - 0.03, 0], [0, 0, 0], [1, 1.05, 1.15]);
      put(cone(0.2, 0.3, 10), '#ffb347', [0, y + 0.18, -0.45], [Math.PI / 2 - 0.4, 0, 0], [0.35, 1, 1.2]);
      put(cone(0.13, 0.26, 8), '#ffb347', [0, y + 0.38, -0.05], [-0.4, 0, 0], [0.3, 1, 1]);
      for (const side of [-1, 1]) {
        put(ball(0.075, 10), WHITE, [side * 0.21, y + 0.14, 0.24]);
        put(ball(0.04, 8), DARK, [side * 0.235, y + 0.15, 0.295]);
        put(ball(0.13, 8), '#ffb347', [side * 0.38, y - 0.02, -0.06], [0, 0, side * 0.5], [0.3, 0.6, 1]);
      }
      break;
    case 'starHat':
      cap('#7b5ea7');
      put(star(0.2), GOLD, [0, y + 0.42, 0.02]);
      for (const side of [-1, 1]) put(ball(0.035, 8), WHITE, [side * 0.2, y + 0.24, 0.12]);
      break;
    case 'chefHat':
      put(tube(0.27, 0.26, 0.18, 18), WHITE, [0, y + 0.12, 0]);
      for (let i = 0; i < 6; i++) put(ball(0.15, 10), WHITE, [Math.sin(i * 1.047) * 0.17, y + 0.3, Math.cos(i * 1.047) * 0.17]);
      put(ball(0.18, 10), WHITE, [0, y + 0.36, 0]);
      break;
    case 'nightCap':
      cap('#5b6db0');
      put(ring(0.27, 0.05), WHITE, [0, y + 0.06, 0], [Math.PI / 2, 0, 0]);
      put(cone(0.2, 0.42), '#5b6db0', [0.12, y + 0.3, -0.05], [-0.2, 0, -0.7]);
      put(ball(0.075, 8), WHITE, [0.31, y + 0.42, -0.09]);
      put(star(0.07), GOLD, [0, y + 0.16, 0.25]);
      break;
    case 'houseHat':
      put(block(0.34, 0.26, 0.3), '#fff0d2', [0, y + 0.24, 0]);
      put(cone(0.33, 0.24, 4), '#e4572e', [0, y + 0.49, 0], [0, Math.PI / 4, 0]);
      put(block(0.09, 0.15, 0.02), '#2a9d8f', [0, y + 0.19, 0.155]);
      for (const side of [-1, 1]) put(block(0.06, 0.06, 0.02), '#9fe0ff', [side * 0.11, y + 0.27, 0.155]);
      put(block(0.06, 0.14, 0.06), '#c96f4a', [0.13, y + 0.52, -0.04]);
      break;
    case 'petalHat':
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        put(ball(0.17, 10), i % 2 ? '#ff8fab' : '#ffb3c6', [Math.sin(a) * 0.3, y + 0.06, Math.cos(a) * 0.3], [0, a, 0], [0.75, 0.3, 1.1]);
      }
      put(dome(0.26), '#ffd02e', [0, y + 0.06, 0], [0, 0, 0], [1, 0.8, 1]);
      put(pill(0.022, 0.12), '#5aa845', [0, y + 0.31, 0]);
      put(ball(0.07, 8), '#5aa845', [0.07, y + 0.37, 0], [0, 0, 0.5], [1.2, 0.4, 0.8]);
      break;
    case 'ladybirdHat':
      put(dome(HEAD_R + 0.05), '#e4572e', [0, y - 0.03, -0.01], [0, 0, 0], [1, 1.05, 1]);
      put(dome(0.2), DARK, [0, y + 0.02, 0.19], [0.5, 0, 0], [1, 0.8, 0.9]);
      for (const side of [-1, 1]) {
        for (const [sx, sy, sz] of [[0.17, 0.25, 0.02], [0.27, 0.08, 0.02], [0.17, 0.17, -0.22]] as const) put(ball(0.055, 8), DARK, [side * sx, y + sy, sz]);
        put(pill(0.014, 0.16), DARK, [side * 0.09, y + 0.36, 0.14], [0.3, 0, -side * 0.5]);
        put(ball(0.045, 8), DARK, [side * 0.14, y + 0.46, 0.17]);
      }
      break;
    case 'minerHat':
      put(dome(HEAD_R + 0.05), '#ffc93c', [0, y - 0.02, -0.01], [0, 0, 0], [1, 0.95, 1]);
      put(new THREE.CylinderGeometry(HEAD_R + 0.12, HEAD_R + 0.12, 0.035, 20), '#e09f1f', [0, y - 0.01, 0.02]);
      put(pill(0.035, 0.42), '#e09f1f', [0, y + 0.3, -0.03], [Math.PI / 2, 0, 0], [1, 1, 0.7]);
      put(tube(0.085, 0.085, 0.09, 14), '#5c6b7a', [0, y + 0.15, 0.33], [Math.PI / 2, 0, 0]);
      put(ball(0.07, 10), '#fff6c9', [0, y + 0.15, 0.37], [0, 0, 0], [1, 1, 0.5]);
      break;
    case 'gemCrown':
      put(tube(HEAD_R + 0.02, HEAD_R - 0.02, 0.13, 20), '#dfe7f0', [0, y + 0.1, 0]);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        put(jewel(0.085), ['#a06ee0', '#38b36b', '#e63956', '#ffb52e', '#6fcdea', '#ff8fd0', '#3f8efc'][i]!, [Math.sin(a) * (HEAD_R - 0.01), y + 0.24, Math.cos(a) * (HEAD_R - 0.01)], [0, a, 0], [0.75, 1.35, 0.75]);
      }
      break;
    case 'penguinHat':
      put(dome(HEAD_R + 0.04), '#34425a', [0, y + 0.08, -0.03], [-0.12, 0, 0], [1, 1, 1]);
      for (const side of [-1, 1]) {
        put(ball(0.11, 10), WHITE, [side * 0.12, y + 0.26, 0.25], [0, 0, 0], [1, 1, 0.6]);
        put(ball(0.04, 8), DARK, [side * 0.11, y + 0.27, 0.32]);
        put(ball(0.13, 8), '#34425a', [side * 0.38, y - 0.06, 0], [0, 0, side * 0.6], [0.35, 1.1, 0.8]);
      }
      put(cone(0.07, 0.18, 8), '#f58220', [0, y + 0.18, 0.4], [Math.PI / 2, 0, 0]);
      break;
    case 'parrotHat':
      put(dome(HEAD_R + 0.05), '#e8402f', [0, y + 0.04, -0.03], [-0.12, 0, 0]);
      for (const side of [-1, 1]) {
        put(ball(0.09, 10), WHITE, [side * 0.15, y + 0.25, 0.24], [0, 0, 0], [1, 1, 0.6]);
        put(ball(0.036, 8), DARK, [side * 0.145, y + 0.255, 0.3]);
        put(ball(0.17, 8), '#3a7fe0', [side * 0.37, y - 0.02, -0.06], [0, 0, side * 0.5], [0.3, 1, 0.8]);
        put(ball(0.1, 8), '#ffd93d', [side * 0.39, y + 0.08, -0.02], [0, 0, side * 0.5], [0.3, 0.8, 0.9]);
      }
      put(cone(0.08, 0.2, 10), GOLD, [0, y + 0.13, 0.4], [Math.PI / 2 + 0.7, 0, 0]);
      put(ball(0.075, 8), GOLD, [0, y + 0.18, 0.34]);
      for (const [i, color] of [[-1, '#ffd93d'], [0, '#3a7fe0'], [1, '#7bc950']] as const) put(pill(0.035, 0.2), color, [i * 0.09, y + 0.44, -0.06], [-0.35, 0, -i * 0.4]);
      break;
    case 'gradCap':
      put(dome(HEAD_R + 0.03), '#3a4a7a', [0, y - 0.02, -0.01], [0, 0, 0], [1, 0.75, 1]);
      put(block(0.72, 0.045, 0.72), '#3a4a7a', [0, y + 0.27, 0], [0.08, 0.5, 0]);
      put(ball(0.035, 8), GOLD, [0, y + 0.31, 0]);
      put(pill(0.013, 0.3), GOLD, [0.16, y + 0.3, 0.12], [0, 0.9, Math.PI / 2]);
      put(pill(0.028, 0.12), GOLD, [0.3, y + 0.19, 0.24]);
      break;
    case 'chickHat':
      put(dome(HEAD_R + 0.05), '#ffd93d', [0, y + 0.05, -0.03], [-0.12, 0, 0]);
      for (const side of [-1, 1]) {
        put(ball(0.045, 8), DARK, [side * 0.13, y + 0.24, 0.27]);
        put(ball(0.14, 8), '#ffc21f', [side * 0.38, y, -0.04], [0, 0, side * 0.7], [0.35, 1, 0.8]);
      }
      put(cone(0.06, 0.15, 8), '#f58220', [0, y + 0.16, 0.38], [Math.PI / 2, 0, 0]);
      for (const x of [-0.05, 0, 0.05]) put(pill(0.02, 0.1), '#ffc21f', [x, y + 0.46, -0.03], [0, 0, -x * 9]);
      break;
    case 'rocketHat':
      put(tube(HEAD_R - 0.02, HEAD_R + 0.03, 0.12, 20), '#3f8efc', [0, y + 0.06, 0]);
      put(tube(0.18, 0.2, 0.3, 16), WHITE, [0, y + 0.26, 0]);
      put(cone(0.2, 0.26, 16), '#e63946', [0, y + 0.53, 0]);
      put(ball(0.075, 10), '#4cc9f0', [0, y + 0.29, 0.17], [0, 0, 0], [1, 1, 0.5]);
      for (let i = 0; i < 3; i++) put(block(0.04, 0.2, 0.14), '#e63946', [Math.sin(i * 2.094 + 1.047) * 0.24, y + 0.2, Math.cos(i * 2.094 + 1.047) * 0.24], [0, i * 2.094 + 1.047, 0]);
      break;
    case 'pumpkinHat':
      for (let i = 0; i < 8; i++) put(ball(0.2, 10), i % 2 ? '#f0932b' : '#f58220', [Math.sin(i * 0.785) * 0.2, y + 0.15, Math.cos(i * 0.785) * 0.2 - 0.02], [0, i * 0.785, 0], [0.8, 1, 1]);
      put(tube(0.035, 0.055, 0.18, 8), '#4f9a40', [0.02, y + 0.4, -0.02], [0, 0, -0.25]);
      put(ball(0.1, 8), '#6bbb5b', [0.14, y + 0.36, 0.02], [0, 0, -0.3], [1.2, 0.25, 0.7]);
      break;
    case 'treeHat':
      for (const [r, height, up] of [[HEAD_R + 0.02, 0.3, 0.14], [0.27, 0.27, 0.32], [0.18, 0.24, 0.48]] as const) put(cone(r, height, 16), '#2f8f57', [0, y + up, -0.01]);
      for (let i = 0; i < 9; i++) put(ball(0.035, 8), ['#e63946', GOLD, '#4cc9f0'][i % 3]!, [Math.sin(i * 2.4) * (0.33 - i * 0.022), y + 0.08 + i * 0.045, Math.cos(i * 2.4) * (0.33 - i * 0.022)]);
      put(star(0.09), GOLD, [0, y + 0.64, -0.01]);
      break;
    case 'partyHat':
      put(cone(0.2, 0.42), '#ff8fab', [0, y + 0.36, 0]);
      for (const [r, up] of [[0.16, 0.25], [0.1, 0.38]] as const) put(ring(r, 0.018), GOLD, [0, y + up, 0], [Math.PI / 2, 0, 0]);
      put(ball(0.06, 8), WHITE, [0, y + 0.58, 0]);
      break;
  }
}

/** A hat by itself, measured from the middle of a head with radius 1. */
export function hatMesh(hat: NonNullable<Avatar['hat']>): THREE.Mesh {
  const s = new Shaper<Joint>();
  addHat(s, hat, '#e4572e');
  const mesh = new THREE.Mesh(s.geometry('head').translate(0, -HEAD_Y, 0).scale(1 / HEAD_R, 1 / HEAD_R, 1 / HEAD_R), paint);
  mesh.castShadow = true;
  return mesh;
}

function addTop(s: Shaper<Joint>, top: number, color: string, skin: string) {
  const long = top === 2 || top === 5;
  s.add('torso', tube(0.17, 0.215, NECK - 0.04), color, { at: [0, (NECK - 0.04) / 2, 0], size: [1, 1, 0.8] });
  s.add('torso', dome(0.17), color, { at: [0, NECK - 0.05, 0], size: [1.05, 0.4, 0.82] });
  if (top === 1) for (const y of [0.1, 0.2, 0.3]) s.add('torso', ring(0.212 - y * 0.1, 0.014), WHITE, { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], size: [1, 0.8, 1] });
  if (top === 2) {
    s.add('torso', ring(0.14, 0.055), color, { at: [0, NECK - 0.02, -0.03], turn: [Math.PI / 2 - 0.25, 0, 0] });
    s.add('torso', block(0.2, 0.09, 0.03), new THREE.Color(color).multiplyScalar(0.8).getStyle(), { at: [0, 0.11, 0.165] });
  }
  if (top === 3) {
    s.add('torso', star(0.095), GOLD, { at: [0, 0.21, 0.158], turn: [-0.1, 0, 0] });
  }
  if (top === 4) s.add('torso', tube(0.2, 0.3, 0.2, 18), color, { at: [0, 0, 0], size: [1, 1, 0.85] });
  if (top === 5) {
    s.add('torso', block(0.09, NECK - 0.05, 0.03), WHITE, { at: [0, NECK / 2 - 0.02, 0.15], turn: [-0.1, 0, 0] });
    for (const y of [0.1, 0.2, 0.3]) s.add('torso', ball(0.016, 6), GOLD, { at: [0.07, y, 0.178 - y * 0.08] });
  }
  for (const arm of ['armL', 'armR'] as const) {
    s.add(arm, pill(0.052, 0.2), skin, { at: [0, -0.14, 0] });
    s.add(arm, ball(0.062, 10), skin, { at: [0, -0.28, 0] });
    s.add(arm, pill(0.068, long ? 0.16 : 0.05), color, { at: [0, long ? -0.11 : -0.05, 0] });
  }
}

function addBottom(s: Shaper<Joint>, bottom: number, color: string, skin: string) {
  s.add('torso', ball(0.205), color, { at: [0, 0.015, 0], size: [1, 0.55, 0.82] });
  for (const leg of ['legL', 'legR'] as const) {
    s.add(leg, pill(0.062, 0.22), skin, { at: [0, -0.2, 0] });
    if (bottom === 0 || bottom === 3) s.add(leg, tube(0.088, 0.088, 0.32), color, { at: [0, -0.17, 0] });
    if (bottom === 1) s.add(leg, tube(0.092, 0.105, 0.16), color, { at: [0, -0.09, 0] });
  }
  if (bottom === 2) s.add('torso', tube(0.19, 0.31, 0.22, 20), color, { at: [0, -0.06, 0], size: [1, 1, 0.9] });
  if (bottom === 3) {
    s.add('torso', block(0.22, 0.19, 0.03), color, { at: [0, 0.18, 0.165], turn: [-0.1, 0, 0] });
    for (const side of [-1, 1]) {
      s.add('torso', block(0.035, 0.17, 0.02), color, { at: [side * 0.09, 0.32, 0.145], turn: [-0.3, 0, 0] });
      s.add('torso', ball(0.018, 6), GOLD, { at: [side * 0.09, 0.255, 0.18] });
    }
  }
}

function addShoes(s: Shaper<Joint>, shoes: number, color: string) {
  for (const leg of ['legL', 'legR'] as const) {
    const sole = (c: string, y: number) => s.add(leg, block(0.13, 0.03, 0.22), c, { at: [0, y, 0.035] });
    if (shoes === 2) {
      sole('#8a5a34', -0.4);
      s.add(leg, block(0.135, 0.025, 0.05), color, { at: [0, -0.35, 0.07] });
      continue;
    }
    s.add(leg, ball(0.085, 10), color, { at: [0, -0.365, 0.03], size: [0.85, 0.65, 1.35] });
    sole(shoes === 0 ? WHITE : DARK, -0.4);
    if (shoes === 1) s.add(leg, tube(0.098, 0.09, 0.15), color, { at: [0, -0.29, 0] });
  }
}

function addExtra(s: Shaper<Joint>, extra: number, color: string) {
  if (extra === 0) {
    for (const x of [-0.11, 0.11]) s.add('head', ring(0.075, 0.013), DARK, { at: [x, HEAD_Y + 0.02, HEAD_R + 0.005] });
    s.add('head', block(0.07, 0.014, 0.014), DARK, { at: [0, HEAD_Y + 0.03, HEAD_R + 0.015] });
  }
  if (extra === 1) {
    s.add('torso', pill(0.13, 0.12), color, { at: [0, 0.2, -0.2], size: [1.15, 1, 0.75] });
    s.add('torso', block(0.17, 0.1, 0.06), GOLD, { at: [0, 0.14, -0.29] });
    for (const x of [-0.12, 0.12]) s.add('torso', block(0.035, 0.3, 0.02), color, { at: [x, 0.23, 0.145], turn: [-0.15, 0, 0] });
  }
  if (extra === 2) {
    s.add('torso', new THREE.CylinderGeometry(0.18, 0.36, 0.62, 16, 1, false, Math.PI * 0.62, Math.PI * 0.76), color, { at: [0, 0.08, -0.03] });
    s.add('torso', ring(0.13, 0.03), GOLD, { at: [0, NECK - 0.02, 0], turn: [Math.PI / 2, 0, 0] });
  }
  if (extra === 3) {
    s.add('torso', ring(0.14, 0.05), color, { at: [0, NECK - 0.01, 0], turn: [Math.PI / 2, 0, 0] });
    s.add('torso', block(0.08, 0.24, 0.04), color, { at: [0.08, NECK - 0.15, 0.17], turn: [-0.1, 0, 0] });
  }
}

/** A hoop with a bag on a stick. The same for everybody, and only made when somebody holds it. */
let net: THREE.BufferGeometry | null = null;
function netShape(): THREE.BufferGeometry {
  if (net) return net;
  const s = new Shaper<'n'>().add('n', tube(0.02, 0.028, 0.95, 7), '#a86f3f', { at: [0, 0.35, 0] });
  s.add('n', ring(0.2, 0.022), '#e4572e', { at: [0, 1.02, 0] });
  s.add('n', new THREE.ConeGeometry(0.19, 0.4, 12, 1, true), '#dff3ff', { at: [0, 1.02, -0.2], turn: [-Math.PI / 2, 0, 0] });
  return (net = s.geometry('n'));
}

let pickaxe: THREE.BufferGeometry | null = null;
function pickaxeShape(): THREE.BufferGeometry {
  if (pickaxe) return pickaxe;
  const s = new Shaper<'p'>().add('p', tube(0.026, 0.032, 0.8, 7), '#a86f3f', { at: [0, 0.28, 0] });
  s.add('p', block(0.09, 0.1, 0.12), '#5c6b7a', { at: [0, 0.66, 0] });
  for (const side of [-1, 1]) s.add('p', cone(0.05, 0.32, 7), '#8d99ae', { at: [0, 0.63, side * 0.2], turn: [side * (Math.PI / 2 + 0.25), 0, 0] });
  return (pickaxe = s.geometry('p'));
}

let hammer: THREE.BufferGeometry | null = null;
function hammerShape(): THREE.BufferGeometry {
  return (hammer ??= new Shaper<'h'>().add('h', tube(0.024, 0.03, 0.5, 7), '#a86f3f', { at: [0, 0.18, 0] }).add('h', block(0.12, 0.13, 0.26), '#5c6b7a', { at: [0, 0.44, 0.02] }).geometry('h'));
}
const TOOLS: Record<Tool, () => THREE.BufferGeometry> = { net: netShape, pickaxe: pickaxeShape, hammer: hammerShape };

/** The backpack of a player's character, in their own colour. It says whose is whose from behind. */
function addPack(s: Shaper<Joint>, { extra, emblem, color }: Avatar) {
  const own = OWN_COLORS[color % OWN_COLORS.length]!;
  // Under a cape there is no room for one: the mark goes on the cape itself.
  const cape = extra !== null && extra % EXTRAS === 2;
  if (!cape) {
    s.add('torso', pill(0.13, 0.12), own, { at: [0, 0.2, -0.2], size: [1.2, 1, 0.75] });
    for (const x of [-0.12, 0.12]) s.add('torso', block(0.035, 0.3, 0.02), own, { at: [x, 0.23, 0.145], turn: [-0.15, 0, 0] });
  }
  const [y, z, lean] = cape ? [0.1, -0.31, 0.28] : [0.2, -0.292, 0];
  s.add('torso', tube(0.125, 0.125, 0.02, 20), own, { at: [0, y, z], turn: [Math.PI / 2 + lean, 0, 0] });
  s.add('torso', emblemShape(emblem, 0.2), WHITE, { at: [0, y, z - 0.008], turn: [lean, Math.PI, 0] });
}

export function buildAvatar(look: Avatar): AvatarModel {
  const s = new Shaper<Joint>();
  const skin = SKINS[look.skin % SKINS.length]!;
  const topColor = pickColor(look.topColor);
  const accent = pickColor(look.bottomColor + 3);
  s.add('head', ball(HEAD_R, 22), skin, { at: [0, HEAD_Y, 0] });
  addFace(s, look.face % FACES, skin);
  addHair(s, look.hair % HAIRS, pickColor(look.hairColor), look.hat !== null);
  if (look.hat !== null) addHat(s, look.hat, topColor);
  addTop(s, look.top % TOPS, topColor, skin);
  addBottom(s, look.bottom % BOTTOMS, pickColor(look.bottomColor), skin);
  addShoes(s, look.shoes % SHOES, pickColor(look.shoesColor));
  if (look.extra !== null) addExtra(s, look.extra % EXTRAS, accent);
  // Villagers have no things of their own to carry.
  if (!(look.id in VILLAGER_LOOKS)) addPack(s, look);
  s.add('can', tube(0.09, 0.11, 0.16), '#4cc9f0');
  s.add('can', tube(0.02, 0.03, 0.2, 8), '#4cc9f0', { at: [0, 0.03, 0.17], turn: [1, 0, 0] });
  s.add('can', ring(0.07, 0.014, Math.PI), '#2b86a8', { at: [0, 0.08, 0], turn: [0, Math.PI / 2, 0] });

  s.add('rod', tube(0.012, 0.03, 1.7, 7), '#a86f3f', { at: [0, 0.72, 0] });
  s.add('rod', tube(0.035, 0.035, 0.26, 8), '#5b3a22', { at: [0, -0.05, 0] });
  s.add('rod', ball(0.055, 8), '#8d99ae', { at: [0, 0.14, 0.05] });

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const joint = (name: Joint, parent: THREE.Object3D, at: Triple) => {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(...at);
    group.add(s.mesh(name));
    parent.add(group);
    return group;
  };
  const torso = joint('torso', body, [0, HIP, 0]);
  const head = joint('head', torso, [0, NECK, 0]);
  const armL = joint('armL', torso, [0.215, NECK - 0.07, 0]);
  const armR = joint('armR', torso, [-0.215, NECK - 0.07, 0]);
  const legL = joint('legL', body, [0.1, HIP, 0]);
  const legR = joint('legR', body, [-0.1, HIP, 0]);
  const can = joint('can', armR, [0, -0.36, 0.08]);
  const rod = joint('rod', armR, [0, -0.34, 0.04]);
  const tip = new THREE.Object3D();
  tip.name = 'rodTip';
  tip.position.y = 1.57;
  rod.add(tip);

  const tools = new Map<Tool, THREE.Mesh>();
  return {
    root,
    showTool(tool) {
      if (tool && !tools.has(tool)) {
        const mesh = new THREE.Mesh(TOOLS[tool](), paint);
        mesh.position.set(0, -0.34, 0.04);
        mesh.rotation.x = 0.7;
        armR.add(mesh);
        tools.set(tool, mesh);
      }
      for (const [kind, mesh] of tools) mesh.visible = kind === tool;
    },
    setPose(pose, t) {
      for (const part of [torso, head, armL, armR, legL, legR, body]) part.rotation.set(0, 0, 0);
      body.position.set(0, 0, 0);
      body.scale.set(1, 1, 1);
      armL.rotation.z = 0.18;
      armR.rotation.z = -0.18;
      can.visible = pose === 'water';
      rod.visible = pose === 'fish';
      const beat = Math.sin(t * 10);
      switch (pose) {
        case 'idle':
          torso.scale.setScalar(1 + Math.sin(t * 2.2) * 0.012);
          head.rotation.z = Math.sin(t * 0.9) * 0.04;
          break;
        case 'walk':
          legL.rotation.x = beat * 0.75;
          legR.rotation.x = -beat * 0.75;
          armL.rotation.x = -beat * 0.65;
          armR.rotation.x = beat * 0.65;
          body.position.y = Math.abs(Math.cos(t * 10)) * 0.05;
          torso.rotation.y = beat * 0.08;
          break;
        case 'hop': {
          const height = Math.sin(Math.min(1, t / 0.5) * Math.PI);
          body.position.y = height * 0.55;
          body.scale.set(1 - height * 0.05, 1 + height * 0.08, 1 - height * 0.05);
          armL.rotation.z = 0.2 + height * 1.8;
          armR.rotation.z = -0.2 - height * 1.8;
          legL.rotation.x = -height * 0.5;
          legR.rotation.x = height * 0.4;
          break;
        }
        case 'wave':
          armR.rotation.z = -2.6 + Math.sin(t * 12) * 0.35;
          head.rotation.z = 0.12;
          break;
        case 'plant':
        case 'harvest': {
          const bend = Math.sin(Math.min(1, t / 0.45) * Math.PI);
          const up = pose === 'harvest' ? Math.max(0, t / 0.45 - 0.6) : 0;
          torso.rotation.x = bend * 0.9;
          armL.rotation.x = armR.rotation.x = -bend * 1.2 - up * 2.4;
          break;
        }
        case 'water':
          armR.rotation.x = -1.15;
          can.rotation.x = 1.1 + 0.55 + Math.sin(t * 9) * 0.12;
          torso.rotation.x = 0.12;
          break;
        case 'sleep':
          body.rotation.x = -Math.PI / 2;
          body.position.set(0, 0.62, 0.7);
          torso.scale.setScalar(1 + Math.sin(t * 1.6) * 0.02);
          break;
        case 'sit':
          legL.rotation.x = -1.45 + Math.sin(t * 2.4) * 0.12;
          legR.rotation.x = -1.45 - Math.sin(t * 2.4) * 0.12;
          armL.rotation.x = armR.rotation.x = -0.5;
          head.rotation.z = Math.sin(t * 0.8) * 0.06;
          break;
        case 'fish': {
          // Swings the rod from over the shoulder to the water.
          const swing = Math.min(1, t / 0.4);
          armR.rotation.x = armL.rotation.x = -2.2 + swing * 1.2;
          armR.rotation.z = 0.1;
          armL.rotation.z = -0.25;
          rod.rotation.x = 0.4 + swing * 1.1;
          torso.rotation.x = (1 - swing) * -0.15 + 0.05;
          head.rotation.x = Math.sin(t * 1.4) * 0.04;
          break;
        }
        case 'swing': {
          const sweep = Math.min(1, t / 0.25);
          const back = Math.max(0, t - 0.3) * 4;
          armR.rotation.x = -2.4 + sweep * 1.5 + back * 0.6;
          armR.rotation.z = -0.5 + sweep * 0.7;
          torso.rotation.y = 0.45 - sweep * 0.8 + back * 0.3;
          torso.rotation.x = sweep * 0.15;
          break;
        }
        case 'swim': case 'float': {
          // Flat through the water, or upright while looking around.
          const quick = pose === 'swim' ? 1 : 0.35;
          const kick = Math.sin(t * 9 * quick);
          const stroke = Math.sin(t * 4.5 * quick);
          body.rotation.x = pose === 'swim' ? 1.05 : 0.3;
          body.position.set(0, 0.35 + Math.sin(t * 1.7) * 0.07, pose === 'swim' ? -0.35 : 0);
          head.rotation.x = pose === 'swim' ? -0.75 : -0.2;
          legL.rotation.x = kick * 0.45;
          legR.rotation.x = -kick * 0.45;
          armL.rotation.z = 1.3 + stroke * 0.9;
          armR.rotation.z = -1.3 - stroke * 0.9;
          break;
        }
        case 'cheer':
          body.position.y = Math.abs(Math.sin(t * 7)) * 0.22;
          armL.rotation.z = 2.7 + Math.sin(t * 14) * 0.25;
          armR.rotation.z = -2.7 - Math.sin(t * 14) * 0.25;
          break;
      }
    },
    dispose() {
      root.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      root.removeFromParent();
    },
  };
}
