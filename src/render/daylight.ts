import * as THREE from 'three';
import { DAY, HOUR } from '../sim/time';

interface Light {
  /** 1 at noon, never below what a child can comfortably play in. */
  strength: number;
  sky: THREE.Color;
  sun: THREE.Color;
  lamps: boolean;
}

const KEYS: [hour: number, strength: number, sky: string, sun: string][] = [
  [0, 0.4, '#24305e', '#8fa6ff'],
  [5, 0.4, '#2c3a6e', '#8fa6ff'],
  [7, 0.8, '#ffd2a6', '#ffcf9e'],
  [9, 1, '#a8e0f7', '#fff4d9'],
  [17, 1, '#a8e0f7', '#fff4d9'],
  [19, 0.7, '#ff9e7a', '#ffb07a'],
  [21.5, 0.4, '#2c3a6e', '#8fa6ff'],
  [24, 0.4, '#24305e', '#8fa6ff'],
];

export function daylight(clock: number): Light {
  const hour = (clock % DAY) / HOUR;
  const next = Math.max(1, KEYS.findIndex(([at]) => at > hour));
  const [fromHour, fromStrength, fromSky, fromSun] = KEYS[next - 1]!;
  const [toHour, toStrength, toSky, toSun] = KEYS[next]!;
  const t = (hour - fromHour) / (toHour - fromHour);
  return {
    strength: fromStrength + (toStrength - fromStrength) * t,
    sky: new THREE.Color(fromSky).lerp(new THREE.Color(toSky), t),
    sun: new THREE.Color(fromSun).lerp(new THREE.Color(toSun), t),
    lamps: hour >= 19 || hour < 6,
  };
}
