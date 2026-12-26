import * as THREE from 'three';
import { DOORMAT, DOORWAY_HALF, DOORWAY_Z, dwellingAt, dwellingX, ROOM_BACK, ROOM_FRONT, ROOMS, STYLES, stylePicture } from '../data/house';
import { PLACES } from '../data/layout';
import { isIndoors, roomOpen, roomStyle } from '../sim/house';
import type { World } from '../sim/types';
import { shines } from './decorations';
import { emblemShape } from './emblems';
import { partColor } from './farms';
import { ball, block, pill, Shaper, star, type Triple } from './shaper';

const HEIGHT = 2.6;
const DOOR_HEIGHT = 2;
const THICK = 0.12;
const DEPTH = ROOM_FRONT - ROOM_BACK;
/** One repeat of a pattern, in metres. */
const REPEAT = { wall: 1.3, floor: 2 };
const WOOD = '#c98a4b';
const TRIM = '#fff8ea';

/** What stays in the house: the bed, the wardrobe and the catalogues. */
function furniture(world: World, dwelling: number): THREE.Mesh {
  const s = new Shaper<'f'>();
  const { bed, wardrobe } = PLACES;
  const at = (p: { x: number; z: number }, x: number, y: number, z: number): Triple => [p.x + x, y, p.z + z];
  s.add('f', block(1.2, 0.3, 1.8), WOOD, { at: at(bed, 0, 0.2, 0) });
  s.add('f', block(1.1, 0.2, 1.7), '#ffffff', { at: at(bed, 0, 0.42, 0) });
  s.add('f', block(1.14, 0.12, 1.1), '#4cc9f0', { at: at(bed, 0, 0.5, 0.31) });
  for (let i = 0; i < 6; i++) s.add('f', ball(0.07, 8), '#ffd93d', { at: at(bed, -0.35 + (i % 3) * 0.35, 0.55, 0.1 + Math.floor(i / 3) * 0.4), size: [1, 0.3, 1] });
  s.add('f', block(0.7, 0.14, 0.38), '#fff3dc', { at: at(bed, 0, 0.56, -0.58) });
  s.add('f', block(1.2, 0.95, 0.12), WOOD, { at: at(bed, 0, 0.48, -0.92) });

  s.add('f', block(1.2, 1.7, 0.55), '#d95d8a', { at: at(wardrobe, 0, 0.9, 0) });
  s.add('f', block(1.35, 0.12, 0.68), '#a83f66', { at: at(wardrobe, 0, 1.8, 0) });
  s.add('f', block(0.04, 1.5, 0.02), '#a83f66', { at: at(wardrobe, 0, 0.9, 0.29) });
  s.add('f', block(0.42, 1.2, 0.03), '#bfe9f5', { at: at(wardrobe, 0.3, 0.95, 0.28) });
  for (const x of [-0.08, 0.07]) s.add('f', ball(0.04, 8), '#ffc93c', { at: at(wardrobe, x, 0.9, 0.31) });
  s.add('f', star(0.17), '#ffc93c', { at: at(wardrobe, -0.3, 1.05, 0.28) });


  ROOMS.forEach(({ catalog }, i) => {
    if (!roomOpen(world, dwelling * ROOMS.length + i)) return;
    s.add('f', block(0.96, 0.8, 0.46), WOOD, { at: at(catalog, 0, 0.42, 0) });
    s.add('f', block(1.04, 0.07, 0.54), '#a86f3f', { at: at(catalog, 0, 0.85, 0) });
    for (const x of [-0.24, 0.24]) s.add('f', block(0.4, 0.62, 0.03), '#dba768', { at: at(catalog, x, 0.42, 0.23) });
    // An open book, leaning towards the reader.
    s.add('f', block(0.72, 0.04, 0.44), '#a86f3f', { at: at(catalog, 0, 1.02, 0), turn: [0.6, 0, 0] });
    for (const side of [-1, 1]) {
      s.add('f', block(0.33, 0.04, 0.4), '#ffffff', { at: at(catalog, side * 0.17, 1.05, 0.02), turn: [0.6, 0, 0] });
      s.add('f', block(0.2, 0.02, 0.14), side < 0 ? '#e4572e' : '#4cc9f0', { at: at(catalog, side * 0.17, 1.1, -0.03), turn: [0.6, 0, 0] });
    }
  });
  // On a farm the doormat shows whose house it is.
  const farm = world.farms[dwelling - 1];
  const owner = farm && world.avatars.find((a) => a.id === farm.owner);
  s.add('f', block(1.3, 0.03, 0.7), farm ? '#5b4636' : '#5fb548', { at: at(DOORMAT, 0, 0.015, 0) });
  s.add('f', block(1.1, 0.035, 0.52), farm ? partColor(world, dwelling - 1, 'mat') : '#8ed17a', { at: at(DOORMAT, 0, 0.018, 0) });
  s.add('f', owner ? emblemShape(owner.emblem, 0.42) : star(0.17), '#fff3dc', { at: at(DOORMAT, 0, 0.03, 0), turn: [-Math.PI / 2, 0, 0] });
  return s.mesh('f');
}

/** The children's house from the inside. Built again when a room opens or gets another look. */
export class HouseView {
  readonly group = new THREE.Group();
  /** From 0 to 1: how bright it is inside. */
  brightness = 1;
  /** How far the floors reach, from left to right. */
  readonly span = { x0: 0, x1: 0 };
  private readonly papers = new Map<string, THREE.MeshStandardMaterial>();
  private readonly sky = new THREE.MeshBasicMaterial();
  private built = '';

  /** The family house, or one of the farmhouses. */
  constructor(private readonly dwelling = 0) {
    this.group.position.x = dwellingX(dwelling);
  }

  private isOpen(world: World, room: number): boolean {
    return roomOpen(world, this.dwelling * ROOMS.length + room);
  }

  private paper(part: 'wall' | 'floor', style: number): THREE.MeshStandardMaterial {
    const key = `${part}${style}`;
    let material = this.papers.get(key);
    if (!material) {
      const map = new THREE.TextureLoader().load(`data:image/svg+xml,${encodeURIComponent(stylePicture(STYLES[part][style]!))}`);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      material = new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
      this.papers.set(key, material);
    }
    return material;
  }

  /** A flat piece of wall or floor, its pattern as large everywhere. */
  private sheet(part: 'wall' | 'floor', style: number, w: number, h: number, at: Triple, turn: Triple): void {
    const shape = new THREE.PlaneGeometry(w, h);
    const uv = shape.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / REPEAT[part], (uv.getY(i) * h) / REPEAT[part]);
    const mesh = new THREE.Mesh(shape, this.paper(part, style));
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    this.group.add(mesh);
  }

  private build(world: World): void {
    for (const child of this.group.children) (child as THREE.Mesh).geometry.dispose();
    this.group.clear();
    this.group.add(furniture(world, this.dwelling));
    const open = ROOMS.filter((_, i) => this.isOpen(world, i));
    const from = this.group.position.x;
    Object.assign(this.span, { x0: from + Math.min(...open.map((r) => r.x0)), x1: from + Math.max(...open.map((r) => r.x1)) });
    const trim = new Shaper<'t' | 'glass'>();
    const add = (w: number, h: number, d: number, color: string, at: Triple) => trim.add('t', block(w, h, d), color, { at });
    ROOMS.forEach((room, i) => {
      if (!this.isOpen(world, i)) return;
      const { wall, floor } = roomStyle(world, this.dwelling * ROOMS.length + i);
      const [w, middle, center] = [room.x1 - room.x0, (room.x0 + room.x1) / 2, (ROOM_BACK + ROOM_FRONT) / 2];
      this.sheet('floor', floor, w, DEPTH, [middle, 0, center], [-Math.PI / 2, 0, 0]);
      this.sheet('wall', wall, w, HEIGHT, [middle, HEIGHT / 2, ROOM_BACK], [0, 0, 0]);
      add(w, 0.3, 0.12, WOOD, [middle, -0.15, ROOM_FRONT + 0.05]);
      add(w, 0.13, 0.05, TRIM, [middle, 0.065, ROOM_BACK + 0.02]);
      add(w + THICK, 0.1, THICK, TRIM, [middle, HEIGHT + 0.05, ROOM_BACK - THICK / 2]);
      for (const side of [-1, 1]) {
        const edge = side < 0 ? room.x0 : room.x1;
        const x = edge - (side * THICK) / 2;
        const turn: Triple = [0, (-side * Math.PI) / 2, 0];
        const next = ROOMS.findIndex((other) => other !== room && (side < 0 ? other.x1 : other.x0) === edge);
        const door = next >= 0 && this.isOpen(world, next);
        const [from, to] = [DOORWAY_Z - DOORWAY_HALF, DOORWAY_Z + DOORWAY_HALF];
        for (const [a, b, low] of door ? [[ROOM_BACK, from, 0], [to, ROOM_FRONT, 0], [from, to, DOOR_HEIGHT]] as const : [[ROOM_BACK, ROOM_FRONT, 0]] as const) {
          this.sheet('wall', wall, b - a, HEIGHT - low, [x, (HEIGHT + low) / 2, (a + b) / 2], turn);
          if (low === 0) {
            add(0.04, 0.13, b - a, TRIM, [x - side * 0.02, 0.065, (a + b) / 2]);
            add(THICK / 2, HEIGHT, 0.04, TRIM, [edge - (side * THICK) / 4, HEIGHT / 2, b]);
          }
        }
        if (door) {
          for (const z of [from, to]) add(THICK / 2 + 0.05, DOOR_HEIGHT, 0.09, TRIM, [edge - (side * THICK) / 4, DOOR_HEIGHT / 2, z]);
          add(THICK / 2 + 0.05, 0.1, to - from + 0.09, TRIM, [edge - (side * THICK) / 4, DOOR_HEIGHT, DOORWAY_Z]);
          this.sheet('floor', floor, THICK, to - from, [edge, 0.002, DOORWAY_Z], [-Math.PI / 2, 0, 0]);
        }
        add(THICK / 2, 0.1, DEPTH, TRIM, [edge - (side * THICK) / 4, HEIGHT + 0.05, center]);
      }
      const { pane } = room;
      trim.add('glass', block(1.1, 1, 0.02), '#ffffff', { at: [pane, 1.6, ROOM_BACK + 0.02] });
      for (const [bw, bh, x, y] of [[1.26, 0.09, 0, 1.1], [1.26, 0.09, 0, 2.1], [0.09, 1.06, -0.58, 1.6], [0.09, 1.06, 0.58, 1.6], [0.05, 1, 0, 1.6], [1.1, 0.05, 0, 1.6]] as const) add(bw, bh, 0.08, TRIM, [pane + x, y, ROOM_BACK + 0.05]);
      add(1.4, 0.07, 0.24, WOOD, [pane, 1.04, ROOM_BACK + 0.13]);
      for (const side of [-1, 1]) trim.add('t', pill(0.13, 0.86), '#ff8fab', { at: [pane + side * 0.66, 1.62, ROOM_BACK + 0.13], size: [1, 1, 0.5] });
      trim.add('t', pill(0.03, 1.6), WOOD, { at: [pane, 2.2, ROOM_BACK + 0.13], turn: [0, 0, Math.PI / 2] });
      for (const side of [-1, 1]) trim.add('t', ball(0.06, 8), WOOD, { at: [pane + side * 0.84, 2.2, ROOM_BACK + 0.13] });
    });
    this.group.add(trim.mesh('t'), new THREE.Mesh(trim.geometry('glass'), this.sky));
  }

  update(world: World, sky: THREE.Color, night: boolean): void {
    const key = JSON.stringify([ROOMS.map((_, i) => this.isOpen(world, i) && roomStyle(world, this.dwelling * ROOMS.length + i)), this.dwelling > 0 && [world.farms[this.dwelling - 1]!.paint, world.avatars.map((a) => [a.color, a.emblem])]]);
    if (key !== this.built) {
      this.built = key;
      this.build(world);
    }
    this.sky.color.copy(sky);
    const lamps = world.decorations.filter((d) => isIndoors(d.gx) && dwellingAt(d.gx) === this.dwelling && shines(d, true)).length;
    // Never too dark to play, and lamps make it cosy at night.
    this.brightness = night ? Math.min(1, 0.62 + lamps * 0.13) : 1;
  }
}
