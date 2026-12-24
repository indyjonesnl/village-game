import * as THREE from 'three';
import { FISH } from '../data/finds';
import { LAGOON } from '../data/island';
import { regionOf } from '../sim/regions';
import type { Slot, World } from '../sim/types';
import { SEA_LEVEL } from './beach';
import { ball, cone, ring, Shaper, tube } from './shaper';

const POND_LEVEL = 0.03;
const LINE_POINTS = 12;

/** The float, the line and the dark shape of a fish coming closer: for each player one. */
class Tackle {
  readonly group = new THREE.Group();
  private readonly float: THREE.Mesh;
  private readonly shape: THREE.Mesh;
  private readonly ripple: THREE.Mesh;
  private readonly line: THREE.Line;

  constructor() {
    this.float = new Shaper<'f'>()
      .add('f', ball(0.11, 12), '#ffffff')
      .add('f', new THREE.SphereGeometry(0.115, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#e4572e')
      .add('f', tube(0.015, 0.015, 0.14, 6), '#2f2f3a', { at: [0, 0.16, 0] })
      .mesh('f');
    const dark = new THREE.MeshBasicMaterial({ color: '#14455c', transparent: true, opacity: 0.45, depthWrite: false });
    const fish = new Shaper<'s'>().add('s', ball(0.2, 12), '#ffffff', { size: [0.55, 0.02, 1] }).add('s', cone(0.13, 0.18, 8), '#ffffff', { at: [0, 0, -0.24], turn: [Math.PI / 2, 0, 0], size: [1, 1, 0.03] });
    this.shape = new THREE.Mesh(fish.geometry('s'), dark);
    this.ripple = new THREE.Mesh(ring(0.3, 0.018).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));
    const points = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINE_POINTS * 3), 3));
    this.line = new THREE.Line(points, new THREE.LineBasicMaterial({ color: '#ffffff' }));
    this.line.frustumCulled = false;
    this.group.add(this.float, this.shape, this.ripple, this.line);
  }

  update(world: World, slot: Slot, tip: THREE.Vector3 | null, time: number): void {
    const line = world.players.find((p) => p.slot === slot)?.line ?? null;
    this.group.visible = line !== null && tip !== null;
    if (!line || !tip) return;
    const sea = ['beach', 'island'].includes(regionOf(line.x)) && Math.hypot(line.x - LAGOON.x, line.z - LAGOON.z) > LAGOON.r + 0.3;
    const level = sea ? SEA_LEVEL : POND_LEVEL + 0.02;
    const bites = line.bite > 0;
    // The float flies out with the cast, bobs, and dives when a fish bites.
    const flight = Math.min(1, line.age / 9);
    const y = bites ? level - 0.05 + Math.sin(time * 22) * 0.05 : level + 0.05 + Math.sin(time * 2.6) * 0.025;
    this.float.position.set(tip.x + (line.x - tip.x) * flight, tip.y + (y - tip.y) * flight + Math.sin(flight * Math.PI) * 0.7, tip.z + (line.z - tip.z) * flight);
    const near = bites ? 0 : Math.min(1, line.wait / 60);
    const angle = time * 0.7 * (0.4 + near) + slot * 2;
    const away = 0.25 + near * 0.9;
    this.shape.visible = flight === 1;
    this.shape.position.set(line.x + Math.sin(angle) * away, level + 0.012, line.z + Math.cos(angle) * away * 0.7);
    this.shape.rotation.y = angle + Math.PI / 2;
    this.shape.scale.setScalar(0.65 + FISH[line.fish].size * 0.4);
    this.ripple.visible = flight === 1;
    const wave = (time * (bites ? 2.2 : 0.6)) % 1;
    this.ripple.position.set(line.x, level + 0.02, line.z);
    this.ripple.scale.setScalar(0.4 + wave * (bites ? 1.9 : 0.8));
    (this.ripple.material as THREE.MeshBasicMaterial).opacity = (1 - wave) * 0.8;
    const at = this.line.geometry.getAttribute('position');
    const end = this.float.position;
    for (let i = 0; i < LINE_POINTS; i++) {
      const t = i / (LINE_POINTS - 1);
      const sag = Math.sin(t * Math.PI) * (bites ? 0.02 : 0.28) * flight;
      at.setXYZ(i, tip.x + (end.x - tip.x) * t, tip.y + (end.y + 0.2 - tip.y) * t - sag, tip.z + (end.z - tip.z) * t);
    }
    at.needsUpdate = true;
  }
}

export class FishingView {
  readonly group = new THREE.Group();
  private readonly tackle = [new Tackle(), new Tackle()];

  constructor() {
    this.group.add(...this.tackle.map((t) => t.group));
  }

  update(world: World, tip: (slot: Slot) => THREE.Vector3 | null, time: number): void {
    for (const slot of [0, 1] as Slot[]) this.tackle[slot]!.update(world, slot, tip(slot), time);
  }
}
