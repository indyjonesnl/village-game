// Development page: every clothing option and pose at a glance.
import * as THREE from 'three';
import { VILLAGER_LOOKS } from '../src/data/avatars';
import { buildAvatar, POSES, type Pose } from '../src/render/avatar';
import { testAvatar } from '../src/sim/testing';
import type { Avatar } from '../src/sim/types';

const base: Avatar = { ...testAvatar('a'), skin: 1, hairColor: 9, topColor: 5, bottomColor: 6, shoesColor: 0 };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const rows: { look: Avatar; pose?: Pose; turn?: number }[][] = [
  [...range(6).map((hair) => ({ look: { ...base, hair } })), ...range(4).map((hair) => ({ look: { ...base, hair: hair + 1 }, turn: 2.6 }))],
  [...range(6).map((hat) => ({ look: { ...base, hat, hair: hat } })), ...(['goldenCrown', 'sprinklerCap', 'partyHat'] as const).map((hat) => ({ look: { ...base, hat, hair: 1 } }))],
  [...range(6).map((top) => ({ look: { ...base, top } })), ...range(4).map((bottom) => ({ look: { ...base, bottom, bottomColor: 0 } }))],
  [...range(3).map((shoes) => ({ look: { ...base, shoes, bottom: 1 } })), ...range(4).map((extra) => ({ look: { ...base, extra }, turn: extra === 1 || extra === 2 ? 2.6 : 0 })), ...range(3).map((face) => ({ look: { ...base, face: face + 1, skin: face * 3 } }))],
  POSES.map((pose) => ({ look: { ...base, hair: 2, top: 3 }, pose })),
  [...Object.values(VILLAGER_LOOKS).map((look) => ({ look })), ...range(2).map((face) => ({ look: { ...base, face: face + 4 } }))],
];
const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfeaf5');
scene.add(new THREE.HemisphereLight('#ffffff', '#9ab87a', 2));
const sun = new THREE.DirectionalLight('#fff3d6', 2);
sun.position.set(3, 6, 8);
scene.add(sun);
rows.forEach((row, r) =>
  row.forEach(({ look, pose = 'idle', turn = 0 }, c) => {
    const model = buildAvatar(look);
    model.setPose(pose, 0.2);
    model.root.position.set((c - 4.5) * 1.35, (2.5 - r) * 2.1 - 0.8, 0);
    model.root.rotation.y = turn;
    scene.add(model.root);
  }),
);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(1500, 1400);
document.body.append(renderer.domElement);
const camera = new THREE.OrthographicCamera(-6.9, 6.9, 6.44, -6.44, 0.1, 50);
camera.position.set(0, 1.5, 12);
camera.lookAt(0, 0, 0);
renderer.render(scene, camera);
document.title = 'ready';
