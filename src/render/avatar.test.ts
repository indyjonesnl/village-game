import * as THREE from 'three';
import { expect, test } from 'vitest';
import {
  allowedHats, BOTTOMS, COLORS, EXTRAS, FACES, HAIRS, HATS, randomAvatar, SHOES, SKINS, TOPS, VILLAGER_LOOKS,
} from '../data/avatars';
import { testAvatar } from '../sim/testing';
import type { Avatar, GiftHat } from '../sim/types';
import { createWorld } from '../sim/world';
import { nextRandom } from '../sim/rng';
import { type AvatarModel, buildAvatar, JOINTS, POSES } from './avatar';

const GIFTS: GiftHat[] = ['goldenCrown', 'sprinklerCap', 'partyHat', 'rainbowHat', 'butterflyHat', 'starHat', 'chefHat', 'nightCap', 'houseHat', 'sailorHat', 'fishHat', 'petalHat', 'gradCap', 'ladybirdHat', 'minerHat', 'gemCrown', 'penguinHat', 'parrotHat', 'chickHat', 'rocketHat', 'pumpkinHat', 'treeHat'];
/** Changes when any shape changes. */
const signature = (model: AvatarModel) => {
  let sum = 0;
  model.root.traverse((o) => {
    if (o instanceof THREE.Mesh) for (const n of o.geometry.getAttribute('position').array) sum += Math.abs(n);
  });
  return sum.toFixed(3);
};
const vertices = (model: AvatarModel) => {
  let sum = 0;
  model.root.traverse((o) => {
    if (o instanceof THREE.Mesh) sum += o.geometry.getAttribute('position').count;
  });
  return sum;
};
const buildAll = (looks: Avatar[]) => {
  for (const look of looks) {
    const model = buildAvatar(look);
    for (const joint of JOINTS) expect(model.root.getObjectByName(joint), joint).toBeDefined();
    const box = new THREE.Box3().setFromObject(model.root);
    expect(box.min.y).toBeGreaterThan(-0.05);
    expect(box.max.y).toBeLessThan(2.2);
    model.dispose();
  }
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const base = testAvatar('a');

test('every option of every part can be built', () => {
  buildAll([
    ...range(FACES).map((face) => ({ ...base, face })),
    ...range(TOPS).map((top) => ({ ...base, top })),
    ...range(BOTTOMS).map((bottom) => ({ ...base, bottom })),
    ...range(SHOES).map((shoes) => ({ ...base, shoes })),
    ...range(EXTRAS).map((extra) => ({ ...base, extra })),
    ...range(SKINS.length).map((skin) => ({ ...base, skin })),
    ...range(COLORS.length).map((hairColor) => ({ ...base, hairColor })),
    ...Object.values(VILLAGER_LOOKS),
  ]);
});

test('every hat fits every hair, and tall hair makes room for it', () => {
  for (const hair of range(HAIRS)) buildAll([...range(HATS), ...GIFTS].map((hat) => ({ ...base, hair, hat })));
  const spiky = { ...base, hair: 5 };
  const bald = buildAvatar({ ...spiky, hat: 0 });
  const other = buildAvatar({ ...base, hair: 0, hat: 0 });
  expect(vertices(bald)).toBe(vertices(other));
});

test('options visibly differ', () => {
  const differ = (key: 'face' | 'hair' | 'top' | 'bottom' | 'shoes', n: number) =>
    expect(new Set(range(n).map((value) => signature(buildAvatar({ ...base, [key]: value })))).size, key).toBe(n);
  differ('hair', HAIRS);
  differ('top', TOPS);
  differ('bottom', BOTTOMS);
  differ('shoes', SHOES);
});

test('unknown numbers from an old or newer save still give a person', () => {
  buildAll([{ ...base, skin: 999, hair: 999, top: 999, bottom: 999, shoes: 999, face: 999, hat: 999, extra: 999 }]);
});

test('1000 dice throws give valid looks without gift hats', () => {
  const w = createWorld(4);
  for (let i = 0; i < 1000; i++) {
    const a = randomAvatar(() => nextRandom(w), 'x');
    expect(a.id).toBe('x');
    for (const [value, max] of [
      [a.skin, SKINS.length], [a.face, FACES], [a.hair, HAIRS], [a.hairColor, COLORS.length], [a.top, TOPS],
      [a.topColor, COLORS.length], [a.bottom, BOTTOMS], [a.shoes, SHOES], [a.hat ?? 0, HATS], [a.extra ?? 0, EXTRAS],
    ] as const) {
      expect(typeof value).toBe('number');
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(max);
    }
  }
});

test('gift hats can be worn only once received', () => {
  expect(allowedHats([])).toEqual([null, 0, 1, 2, 3, 4, 5]);
  expect(allowedHats(['partyHat'])).toEqual([null, 0, 1, 2, 3, 4, 5, 'partyHat']);
});

test('a character costs few draw calls and cleans up after itself', () => {
  const model = buildAvatar({ ...base, hat: 1, extra: 1 });
  const geometries = new Set<THREE.BufferGeometry>();
  model.root.traverse((o) => {
    if (o instanceof THREE.Mesh) geometries.add(o.geometry);
  });
  expect(geometries.size).toBeLessThanOrEqual(8);
  let disposed = 0;
  for (const g of geometries) g.addEventListener('dispose', () => disposed++);
  model.dispose();
  expect(disposed).toBe(geometries.size);
});

test('every pose moves without breaking the figure', () => {
  const model = buildAvatar(base);
  for (const pose of POSES)
    for (let t = 0; t < 2; t += 0.1) {
      model.setPose(pose, t);
      model.root.traverse((o) => {
        for (const n of [...o.position.toArray(), o.rotation.x, o.rotation.y, o.rotation.z]) expect(Number.isFinite(n)).toBe(true);
      });
    }
  model.setPose('walk', 0.15);
  const leg = model.root.getObjectByName('legL')!.rotation.x;
  model.setPose('idle', 0);
  expect(model.root.getObjectByName('legL')!.rotation.x).not.toBeCloseTo(leg);
});
