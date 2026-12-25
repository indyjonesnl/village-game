import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EMBLEMS } from '../data/avatars';
import { EMBLEM_SHAPES } from '../data/emblems';

/** A character's mark as a thin solid shape around the middle, facing +z. */
export function emblemShape(emblem: number, size: number): THREE.BufferGeometry {
  const shapes = EMBLEM_SHAPES[EMBLEMS[emblem % EMBLEMS.length]!].map((part) => {
    if (!('r' in part)) return new THREE.Shape(part.map(([x, y]) => new THREE.Vector2(x - 24, 24 - y)));
    return new THREE.Shape(new THREE.Path().absarc(part.x - 24, 24 - part.y, part.r, 0, Math.PI * 2).getPoints(14));
  });
  return mergeVertices(new THREE.ExtrudeGeometry(shapes, { depth: 1.5, bevelEnabled: false }).scale(size / 48, size / 48, size / 48));
}
