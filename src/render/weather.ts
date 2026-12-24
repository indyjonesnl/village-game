import * as THREE from 'three';
import { BOUND } from '../data/layout';
import { seasonOf } from '../sim/seasons';
import type { SeasonId, World } from '../sim/types';

const DROPS = 750;
/** Below the camera, so nothing fills the view. */
const HIGH = 6.2;
const REACH = BOUND + 3;

interface Fall {
  count: number;
  colors: string[];
  size: THREE.Vector3;
  speed: number;
  sway: number;
}

/** What drifts through the air of the village. */
const FALLING: Partial<Record<SeasonId, Fall>> = {
  spring: { count: 90, colors: ['#ffc4dc', '#ffe3ee', '#ffffff'], size: new THREE.Vector3(0.07, 0.02, 0.05), speed: 0.55, sway: 0.6 },
  autumn: { count: 200, colors: ['#e58a3c', '#cc6238', '#f0b63a', '#a8672f'], size: new THREE.Vector3(0.12, 0.025, 0.08), speed: 0.8, sway: 0.8 },
  winter: { count: 420, colors: ['#ffffff'], size: new THREE.Vector3(0.06, 0.06, 0.06), speed: 0.7, sway: 0.35 },
};

/** Scattered evenly, the same every time. */
const spread = (i: number, step: number) => ((i * step) % 1) * 2 * REACH - REACH;

/** Rain, snowflakes, leaves and petals. Calm, and never in the way. */
export class WeatherView {
  readonly group = new THREE.Group();
  private readonly rain: THREE.InstancedMesh;
  private readonly flakes: THREE.InstancedMesh;
  private readonly at = new THREE.Object3D();
  private season: SeasonId | null = null;

  constructor() {
    this.rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.024, 0.5, 0.024), new THREE.MeshBasicMaterial({ color: '#d4f0ff', transparent: true, opacity: 0.6, depthWrite: false }), DROPS);
    this.flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial(), 420);
    for (const mesh of [this.rain, this.flakes]) mesh.frustumCulled = false;
    this.group.add(this.rain, this.flakes);
  }

  update(world: World, time: number): void {
    const season = seasonOf(world);
    const fall = FALLING[season];
    this.rain.visible = world.rain > 0;
    this.flakes.visible = fall !== undefined && world.rain === 0;
    if (this.rain.visible) {
      this.at.rotation.set(0, 0, 0.12);
      this.at.scale.setScalar(1);
      for (let i = 0; i < DROPS; i++) {
        const y = HIGH - ((time * 13 + i * 0.731) % HIGH);
        this.at.position.set(spread(i, 0.618) - y * 0.12, y, spread(i, 0.7549));
        this.at.updateMatrix();
        this.rain.setMatrixAt(i, this.at.matrix);
      }
      this.rain.instanceMatrix.needsUpdate = true;
    }
    if (!fall || !this.flakes.visible) return;
    if (season !== this.season) {
      this.season = season;
      this.flakes.count = fall.count;
      const color = new THREE.Color();
      for (let i = 0; i < fall.count; i++) this.flakes.setColorAt(i, color.set(fall.colors[i % fall.colors.length]!));
      this.flakes.instanceColor!.needsUpdate = true;
    }
    this.at.scale.copy(fall.size);
    for (let i = 0; i < fall.count; i++) {
      const y = HIGH - ((time * fall.speed * (0.8 + (i % 5) * 0.1) + i * 0.731) % HIGH);
      this.at.position.set(spread(i, 0.618) + Math.sin(time + i) * fall.sway, y, spread(i, 0.7549) + Math.cos(time * 0.8 + i) * fall.sway);
      this.at.rotation.set(Math.sin(time * 1.3 + i), i, Math.cos(time * 1.1 + i));
      this.at.updateMatrix();
      this.flakes.setMatrixAt(i, this.at.matrix);
    }
    this.flakes.instanceMatrix.needsUpdate = true;
  }
}
