import * as THREE from 'three';
import type { SeasonId } from '../sim/types';

/** Plants change with the year; of a building only the roof turns white. */
export type Dress = 'plants' | 'building';

const SNOW = new THREE.Color('#dfeaf6');
const SNOW_SHADE = new THREE.Color('#cbdaea');
const FROST = new THREE.Color('#cfdfe6');
const BLOSSOM = new THREE.Color('#ffc4dc');
const GOLD = new THREE.Color('#f0b63a');
const ORANGE = new THREE.Color('#e58a3c');
const RED = new THREE.Color('#cc6238');
const DRY_GRASS = new THREE.Color('#c9b85c');
const ROOFS = new Set(['e4572e', '3a6ea5', '5aa845', 'd95d8a', '7b5ea7', '2a9d8f', '7d4f2b', 'b5653a', 'c65f3a']);
/** Lower than this lies flat on the ground. */
const FLAT = 0.08;
/** Higher than this there is only sky above a building. */
const OPEN_AIR = 2.35;
const EVERGREEN = 0.33;

const hsl = { h: 0, s: 0, l: 0 };

/** The colour that something green, or the top of a roof, has in a season. */
export function seasonColor(base: THREE.Color, y: number, up: number, kind: Dress, season: SeasonId): THREE.Color {
  if (season === 'summer') return base;
  if (kind === 'building') return season === 'winter' && up > 0.3 && (y > OPEN_AIR || ROOFS.has(base.getHexString())) ? SNOW : base;
  base.getHSL(hsl, THREE.SRGBColorSpace);
  const { h, s, l } = hsl;
  if (h < 0.2 || h > 0.42 || s < 0.2) return base;
  if (season === 'winter') return y < FLAT ? (l > 0.6 ? SNOW : SNOW_SHADE) : up > 0.2 ? SNOW : base.clone().lerp(FROST, 0.35);
  if (y < FLAT) return season === 'autumn' ? base.clone().lerp(DRY_GRASS, 0.55) : base;
  if (h > EVERGREEN) return base;
  if (season === 'spring') return y > 1.2 && l > 0.53 ? BLOSSOM : base;
  return l > 0.53 ? GOLD : l > 0.46 ? ORANGE : RED;
}

/** Puts the colours of a season on things that were built once. */
export class Wardrobe {
  private readonly shapes = new Map<THREE.BufferGeometry, { kind: Dress; base: Float32Array }>();
  private readonly plain: { material: THREE.MeshStandardMaterial; base: THREE.Color }[] = [];
  private worn: SeasonId = 'summer';

  add(kind: Dress, ...things: THREE.Object3D[]): void {
    for (const thing of things)
      thing.traverse((part) => {
        if (!(part instanceof THREE.Mesh)) return;
        const colors = part.geometry.getAttribute('color');
        if (colors) this.shapes.set(part.geometry, { kind, base: new Float32Array(colors.array) });
        else if (kind === 'plants') this.plain.push({ material: part.material, base: part.material.color.clone() });
      });
  }

  /** Returns whether anything changed. */
  wear(season: SeasonId): boolean {
    if (season === this.worn) return false;
    this.worn = season;
    const base = new THREE.Color();
    for (const [shape, { kind, base: from }] of this.shapes) {
      const [color, position, normal] = ['color', 'position', 'normal'].map((name) => shape.getAttribute(name)!) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
      for (let i = 0; i < color.count; i++) {
        base.fromArray(from, i * 3);
        seasonColor(base, position.getY(i), normal.getY(i), kind, season).toArray(color.array, i * 3);
      }
      color.needsUpdate = true;
    }
    for (const { material, base: from } of this.plain) material.color.copy(seasonColor(from, 0, 1, 'plants', season));
    return true;
  }
}
