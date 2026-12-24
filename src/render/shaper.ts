import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export type Triple = [number, number, number];
export interface Placement {
  at?: Triple;
  turn?: Triple;
  size?: Triple | number;
}

/** One material for everything built from shapes; the colours are in the vertices. */
export const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });

/** Collects simple coloured shapes per group and melts each group into one geometry. */
export class Shaper<Key extends string> {
  private parts = new Map<Key, THREE.BufferGeometry[]>();

  add(key: Key, shape: THREE.BufferGeometry, color: string, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Placement = {}): this {
    const scale = typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size);
    shape.applyMatrix4(
      new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), scale),
    );
    const { r, g, b } = new THREE.Color(color);
    const count = shape.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    shape.deleteAttribute('uv');
    const list = this.parts.get(key) ?? [];
    list.push(shape);
    this.parts.set(key, list);
    return this;
  }

  geometry(key: Key): THREE.BufferGeometry {
    const shapes = this.parts.get(key);
    if (!shapes) throw new Error(`Nothing was added to ${key}`);
    const merged = mergeGeometries(shapes);
    for (const shape of shapes) shape.dispose();
    this.parts.delete(key);
    return merged;
  }

  mesh(key: Key, material: THREE.Material = paint): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geometry(key), material);
    mesh.castShadow = true;
    return mesh;
  }
}

export const ball = (r: number, detail = 14) => new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7));
export const dome = (r: number, reach = 0.5) => new THREE.SphereGeometry(r, 18, 9, 0, Math.PI * 2, 0, Math.PI * reach);
export const tube = (top: number, bottom: number, height: number, sides = 14) => new THREE.CylinderGeometry(top, bottom, height, sides);
export const pill = (r: number, length: number) => new THREE.CapsuleGeometry(r, length, 4, 10);
export const ring = (r: number, thick: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, thick, 7, 18, arc);
/** A five-pointed star lying flat against the chest. */
export function star(r: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(
    Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return new THREE.Vector2(Math.sin(a), Math.cos(a)).multiplyScalar(i % 2 ? r * 0.45 : r);
    }),
  );
  return mergeVertices(new THREE.ExtrudeGeometry(shape, { depth: 0.015, bevelEnabled: false }));
}
/** A cut stone with flat sides. */
export function jewel(r: number): THREE.BufferGeometry {
  const shape = new THREE.OctahedronGeometry(r);
  return shape.setIndex(Array.from({ length: shape.getAttribute('position').count }, (_, i) => i));
}
export const cone = (r: number, height: number, sides = 14) => new THREE.ConeGeometry(r, height, sides);
export const block = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

