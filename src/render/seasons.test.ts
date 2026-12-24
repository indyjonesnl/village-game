import * as THREE from 'three';
import { expect, test } from 'vitest';
import { seasonColor } from './seasons';

const look = (color: string, y: number, up: number, season: Parameters<typeof seasonColor>[4], kind: 'plants' | 'building' = 'plants') => `#${seasonColor(new THREE.Color(color), y, up, kind, season).getHexString()}`;

test('leaves turn in autumn, evergreens and trunks do not', () => {
  expect(look('#74c25a', 2, 0, 'autumn')).not.toBe('#74c25a');
  for (const color of ['#3f8f4a', '#7d4f2b', '#ecd3a0', '#5cc4e8']) expect(look(color, 1, 0, 'autumn'), color).toBe(color);
});

test('in winter snow lies on top of trees and roofs, but not on paths, the pond or walls', () => {
  const white = (color: string) => new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).l > 0.8;
  expect(white(look('#4a9f54', 2, 0.8, 'winter'))).toBe(true);
  expect(white(look('#86c863', 0.006, 1, 'winter'))).toBe(true);
  expect(white(look('#5aa845', 3, 0.8, 'winter', 'building'))).toBe(true);
  for (const color of ['#ecd3a0', '#5cc4e8']) expect(look(color, 0.02, 1, 'winter'), color).toBe(color);
  expect(look('#d8f0f5', 1, 0, 'winter', 'building')).toBe('#d8f0f5');
});

test('buildings keep their own green all year, and summer is as things were made', () => {
  expect(look('#5aa845', 3, 0.8, 'autumn', 'building')).toBe('#5aa845');
  expect(look('#74c25a', 2, 0.5, 'summer')).toBe('#74c25a');
});
