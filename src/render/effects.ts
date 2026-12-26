import { BAKE_TABLES, COUNTERS } from '../data/interiors';
import * as THREE from 'three';
import { DECO_COLORS } from '../data/decorations';
import { STAGE } from '../data/festivals';
import { FLOWERS } from '../data/flowers';
import { PLACES, type Point, tileCenter } from '../data/layout';
import type { GameEvent } from '../sim/step';
import type { Slot, World } from '../sim/types';

/** Where everybody looks when somebody new moves in. */
export const NEW_HOMES = { newcomer: PLACES.emptyHouse, baker: PLACES.bakery, curator: PLACES.museum, florist: PLACES.flowerShop, teacher: PLACES.school, smith: PLACES.workshop };
const LIMIT = 1200;
/** A rocket climbs this long, to a point that both halves of the screen can see. */
const CLIMB = 0.95;
const MAX_ROCKETS = 6;
const PETALS = 64;
const MAX_COINS = 40;
const GLITTER = '#ffc93c';
const PARTY = ['#ff6b8b', '#ffc93c', '#4cc9f0', '#7bc950', '#b79cff'];

interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  age: number;
  life: number;
  gravity: number;
  color: THREE.Color;
}

interface Burst {
  count: number;
  colors: string[];
  speed: number;
  up: number;
  size: number;
  life: number;
  gravity?: number;
  spread?: number;
}

/** Drops, sparkles, coins and confetti. Everything rises, falls and shrinks; nothing flashes. */
export class Effects {
  readonly mesh: THREE.InstancedMesh;
  private bits: Bit[] = [];
  private rockets: { x: number; y: number; z: number; age: number; color: string }[] = [];
  private partyLeft = 0;
  private readonly at = new THREE.Object3D();

  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshBasicMaterial(), LIMIT);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  get count(): number {
    return this.bits.length;
  }

  private burst(x: number, y: number, z: number, b: Burst): void {
    for (let i = 0; i < b.count && this.bits.length < LIMIT; i++) {
      const a = Math.random() * Math.PI * 2;
      const out = b.speed * (0.4 + Math.random() * 0.6);
      const spread = b.spread ?? 0.15;
      this.bits.push({
        x: x + Math.sin(a) * spread * Math.random(),
        y,
        z: z + Math.cos(a) * spread * Math.random(),
        vx: Math.sin(a) * out,
        vy: b.up * (0.6 + Math.random() * 0.6),
        vz: Math.cos(a) * out,
        size: b.size * (0.7 + Math.random() * 0.6),
        age: 0,
        life: b.life * (0.7 + Math.random() * 0.5),
        gravity: b.gravity ?? 9,
        color: new THREE.Color(b.colors[i % b.colors.length]),
      });
    }
  }

  /** A slow round flower of light. It drifts apart and shrinks. */
  private bloom(x: number, y: number, z: number, color: string): void {
    for (let i = 0; i < PETALS && this.bits.length < LIMIT; i++) {
      const up = 1 - (2 * (i + 0.5)) / PETALS;
      const [a, flat, speed] = [i * 2.4, Math.sqrt(1 - up * up), i % 4 ? 2.1 : 1.2];
      this.bits.push({ x, y, z, vx: Math.sin(a) * flat * speed, vy: up * speed + 0.35, vz: Math.cos(a) * flat * speed * 0.6, size: 0.1, age: 0, life: 1.9 + (i % 5) * 0.12, gravity: 0.7, color: new THREE.Color(i % 4 ? color : '#fff3d6') });
    }
  }

  private climb(seconds: number): void {
    this.rockets = this.rockets.filter((rocket) => {
      rocket.age += seconds;
      const share = Math.min(1, rocket.age / CLIMB);
      const [x, y, z] = [STAGE.x + (rocket.x - STAGE.x) * share, 1 + (rocket.y - 1) * (1 - (1 - share) ** 2), STAGE.z + (rocket.z - STAGE.z) * share];
      if (share === 1) this.bloom(x, y, z, rocket.color);
      else this.burst(x, y, z, { count: 1, colors: ['#fff3b0'], speed: 0.1, up: -0.2, size: 0.09, life: 0.5, gravity: 0.5, spread: 0.02 });
      return share < 1;
    });
  }

  private partyAt: Point = PLACES.emptyHouse;

  onEvent(event: GameEvent, world: World): void {
    const tile = (index: number) => tileCenter(world.tiles[index]!);
    const above = (slot: Slot, burst: Burst) => {
      const player = world.players.find((p) => p.slot === slot);
      if (player) this.burst(player.x, 1.5, player.z, burst);
    };
    switch (event.type) {
      case 'planted':
        for (const i of event.tiles) this.burst(tile(i).x, 0.15, tile(i).z, { count: 7, colors: ['#8a5a35', '#a06a3f'], speed: 0.9, up: 1.8, size: 0.05, life: 0.45 });
        break;
      case 'watered':
        for (const i of event.tiles) this.burst(tile(i).x, 0.9, tile(i).z, { count: 14, colors: ['#38b6ff', '#9fe0ff'], speed: 0.5, up: 0.6, size: 0.05, life: 0.6, spread: 0.45 });
        break;
      case 'harvested': {
        const { x, z } = tile(event.tile);
        if (event.golden) this.burst(x, 0.5, z, { count: 40, colors: ['#ffc93c', '#fff3b0', '#ffe066'], speed: 2, up: 4.5, size: 0.08, life: 1.3, gravity: 5 });
        else this.burst(x, 0.4, z, { count: 14, colors: ['#7bc950', '#ffffff', '#ffe08a'], speed: 1.3, up: 2.8, size: 0.06, life: 0.7 });
        break;
      }
      case 'sold':
        this.burst(PLACES.crate.x, 0.8, PLACES.crate.z, { count: Math.min(MAX_COINS, 3 + Math.ceil(event.coins / 5)), colors: ['#ffc93c', '#ffdf70'], speed: 1.2, up: 5, size: 0.1, life: 1.1 });
        break;
      case 'ideaBought':
        this.burst(PLACES.ideaTree.x, 3, PLACES.ideaTree.z + 1.3, { count: 50, colors: ['#ffc4d6', '#ffffff', '#ffe45e'], speed: 2.2, up: 2.5, size: 0.09, life: 1.8, gravity: 2.5, spread: 1.2 });
        break;
      case 'sprinklerPlaced': case 'sprinklerPicked': {
        const { x, z } = tile(event.tile);
        this.burst(x, 0.5, z, { count: 20, colors: ['#bdeafc', '#4cc9f0'], speed: 1.8, up: 2.6, size: 0.06, life: 0.8 });
        break;
      }
      case 'rocket':
        if (this.rockets.length < MAX_ROCKETS) this.rockets.push({ x: STAGE.x + (Math.random() - 0.5) * 6, y: 2 + Math.random() * 0.7, z: STAGE.z - 1 - Math.random() * 1.5, age: 0, color: DECO_COLORS[event.color]! });
        break;
      case 'eggFound':
        this.burst(event.x, 0.4, event.z, { count: 18, colors: ['#ff8fd0', '#ffc93c', '#5db7f0', '#ffffff'], speed: 1.4, up: 3, size: 0.07, life: 0.9, gravity: 5 });
        break;
      case 'soupAdded':
        this.burst(STAGE.x, 1.2, STAGE.z, { count: 14, colors: ['#f0913a', '#ffd9a0'], speed: 0.8, up: 2.4, size: 0.07, life: 0.7, spread: 0.3 });
        break;
      case 'soupEaten':
        above(event.slot, { count: 12, colors: ['#ff6b8b', '#ffb3c6'], speed: 0.6, up: 1.6, size: 0.08, life: 1.2, gravity: 0, spread: 0.3 });
        break;
      case 'hung':
        this.burst(STAGE.x, 1.8, STAGE.z + 0.9, { count: 14, colors: ['#fff3b0', '#ffffff', GLITTER], speed: 0.9, up: 1.2, size: 0.06, life: 1.1, gravity: 1.2, spread: 0.7 });
        break;
      case 'parcelOpened':
        this.burst(event.x, 0.4, event.z, { count: 34, colors: PARTY, speed: 1.8, up: 4, size: 0.07, life: 1.4, gravity: 4 });
        break;
      case 'gift': case 'giftPiece': case 'allEggs':
        for (const slot of [0, 1] as Slot[]) above(slot, { count: 35, colors: PARTY, speed: 2, up: 4, size: 0.07, life: 1.6, gravity: 4 });
        break;
      case 'petted': case 'fed': case 'animalComes': case 'bathed': {
        const animal = world.animals.find((a) => a.id === event.animal);
        const count = event.type === 'fed' && event.favourite ? 18 : 8;
        if (animal) this.burst(animal.x, 0.9, animal.z, { count, colors: ['#ff6b8b', '#ffb3c6'], speed: 0.7, up: 1.6, size: 0.08, life: 1.1, gravity: 0, spread: 0.3 });
        break;
      }
      case 'animalBought': case 'animalJoined':
        above(event.slot, { count: 40, colors: PARTY, speed: 2.2, up: 4, size: 0.07, life: 1.6, gravity: 4 });
        break;
      case 'fencePlaced': case 'fencePicked':
        this.burst(event.gx, 0.15, event.gz, { count: 8, colors: ['#dba768', '#7bc950'], speed: 1, up: 1.6, size: 0.05, life: 0.45 });
        break;
      case 'decoPlaced': case 'decoTaken':
        this.burst(event.x, 0.3, event.z, { count: 16, colors: ['#ffffff', '#ffe08a', '#7bc950'], speed: 1.6, up: 2.4, size: 0.06, life: 0.7, spread: 0.5 });
        break;
      case 'decoPainted':
        this.burst(event.x, 0.8, event.z, { count: 16, colors: [DECO_COLORS[event.color]!, '#ffffff'], speed: 1.3, up: 2, size: 0.07, life: 0.7, spread: 0.4 });
        break;
      case 'hugged':
        this.burst(event.x, 0.9, event.z, { count: 12, colors: ['#ff6b8b', '#ffb3c6'], speed: 0.7, up: 1.6, size: 0.08, life: 1.1, gravity: 0, spread: 0.3 });
        break;
      case 'played':
        this.burst(event.x, 1.3, event.z, { count: 16, colors: PARTY, speed: 0.6, up: 1.8, size: 0.08, life: 1.6, gravity: 0, spread: 0.6 });
        break;
      case 'farmGrown':
        this.burst(event.x, 1, event.z, { count: 45, colors: PARTY, speed: 2.4, up: 4, size: 0.08, life: 1.5, gravity: 4, spread: 1.5 });
        break;
      case 'farmPainted': case 'restyled':
        above(event.slot, { count: 24, colors: PARTY, speed: 1.6, up: 2.5, size: 0.07, life: 1.1, gravity: 4 });
        break;
      case 'cosier':
        for (const slot of [0, 1] as Slot[]) above(slot, { count: 14, colors: ['#ff6b8b', '#ffb3c6'], speed: 0.8, up: 2, size: 0.09, life: 1.4, gravity: 0, spread: 0.4 });
        break;
      case 'collected':
        this.burst(event.x, 0.4, event.z, { count: event.golden ? 40 : 12, colors: event.golden ? ['#ffc93c', '#fff3b0'] : ['#ffffff', '#fff3b0'], speed: 1.5, up: 3, size: 0.07, life: 0.9, gravity: 5 });
        break;
      case 'cast':
        this.burst(event.x, 0.05, event.z, { count: 6, colors: ['#ffffff', '#9fe0ff'], speed: 0.5, up: 1, size: 0.05, life: 0.5 });
        break;
      case 'fishBites':
        this.burst(event.x, 0.05, event.z, { count: 26, colors: ['#ffffff', '#9fe0ff', '#4cc9f0'], speed: 1.3, up: 3.4, size: 0.07, life: 0.8, spread: 0.25 });
        break;
      case 'fishAway':
        this.burst(event.x, 0.05, event.z, { count: 7, colors: ['#ffffff', '#bdeafc'], speed: 0.4, up: 0.8, size: 0.06, life: 0.9, gravity: 0.6, spread: 0.3 });
        break;
      case 'found':
        above(event.slot, { count: event.golden || event.first ? 36 : 12, colors: event.golden ? ['#ffc93c', '#fff3b0'] : ['#ffffff', '#9fe0ff', '#fff3b0'], speed: 1.6, up: 3, size: 0.07, life: 1, gravity: 5 });
        break;
      case 'netMissed':
        this.burst(event.x, 0.7, event.z, { count: 5, colors: ['#ffffff', '#dff3ff'], speed: 0.8, up: 0.9, size: 0.05, life: 0.5, gravity: 1 });
        break;
      case 'knocked':
        this.burst(event.x, 2.2, event.z + 0.6, { count: event.log ? 26 : 9, colors: ['#5fae4b', '#8ad678', '#c98a4b'], speed: 0.9, up: 0.8, size: 0.08, life: 1.4, gravity: 3, spread: 0.9 });
        break;
      case 'shaken':
        this.burst(event.x, 2.6, event.z, { count: event.fruit ? 24 : 9, colors: ['#66b552', '#4f9a40', event.fruit === 'banana' ? '#ffd93d' : '#a8794b'], speed: 1, up: 0.8, size: 0.09, life: 1.2, gravity: 3, spread: 0.9 });
        break;
      case 'opened':
        this.burst(event.x, 0.6, event.z, { count: 26, colors: ['#ffffff', '#bdeafc', '#fff3b0'], speed: 0.9, up: 1.8, size: 0.08, life: 1.6, gravity: -0.6, spread: 0.4 });
        break;
      case 'mined':
        this.burst(event.x, 0.8, event.z, { count: event.stone ? 26 : 9, colors: event.stone ? ['#a4afb9', '#c0c9d1', '#ffe08a'] : ['#c0c9d1', '#ffffff'], speed: 1.5, up: 2.6, size: event.stone ? 0.08 : 0.05, life: 0.7, spread: 0.5 });
        break;
      case 'cartCame':
        this.burst(event.x, 0.9, event.z, { count: event.crops > 0 ? 34 : 6, colors: ['#7bc950', '#ffc93c', '#e4572e', '#ffffff'], speed: 1.5, up: 3.4, size: 0.08, life: 1.1, spread: 0.4 });
        break;
      case 'gotStar':
        this.burst(event.x, 0.9, event.z, { count: 18, colors: ['#ffc93c', '#fff3b0'], speed: 1.4, up: 3, size: 0.08, life: 0.8, gravity: 4 });
        break;
      case 'bumped': case 'snowballStuck':
        this.burst(event.x, 1, event.z, { count: 26, colors: ['#ffffff', '#dcecfa'], speed: 1.6, up: 2.2, size: 0.11, life: 0.9, gravity: 5, spread: 0.6 });
        break;
      case 'snowmanMade':
        this.burst(event.x, 1.6, event.z, { count: 44, colors: ['#ffffff', ...PARTY], speed: 2, up: 3.6, size: 0.08, life: 1.6, gravity: 4 });
        break;
      case 'wildFed': case 'wildPetted':
        this.burst(event.x, 0.9, event.z, { count: event.type === 'wildFed' ? 18 : 8, colors: ['#ff6b8b', '#ffb3c6'], speed: 0.7, up: 1.6, size: 0.08, life: 1.1, gravity: 0, spread: 0.3 });
        break;
      case 'rode': case 'sledging':
        above(event.slot, { count: 14, colors: ['#ffffff', '#c7a3f2'], speed: 1.4, up: 1.4, size: 0.07, life: 0.9, gravity: 1 });
        break;
      case 'foraged':
        this.burst(event.x, 0.2, event.z, { count: 10, colors: ['#7bc950', '#ffffff', event.id === 'berries' ? '#5b6fd0' : '#e4572e'], speed: 1.1, up: 2.4, size: 0.06, life: 0.6 });
        break;
      case 'donated':
        above(event.slot, { count: 24, colors: PARTY, speed: 1.6, up: 2.5, size: 0.07, life: 1.1, gravity: 4 });
        break;
      case 'flowerPlanted': case 'flowerTaken':
        this.burst(event.x, 0.15, event.z, { count: 9, colors: ['#8a5a35', '#7bc950'], speed: 0.9, up: 1.8, size: 0.05, life: 0.45 });
        break;
      case 'flowerPicked':
        this.burst(event.x, 0.5, event.z, { count: 16, colors: [FLOWERS[event.kind].color, '#ffffff'], speed: 1.3, up: 2.8, size: 0.06, life: 0.8 });
        break;
      case 'flowersWatered':
        for (const { x, z } of event.at) this.burst(x, 0.8, z, { count: 10, colors: ['#38b6ff', '#9fe0ff'], speed: 0.5, up: 0.6, size: 0.05, life: 0.6, spread: 0.3 });
        break;
      case 'flowersMixed':
        for (const { kind, x, z } of event.flowers) this.burst(x, 0.6, z, { count: 24, colors: [FLOWERS[kind].color, '#ffffff', '#ffe08a'], speed: 0.9, up: 2.4, size: 0.07, life: 1.8, gravity: 1.5, spread: 0.3 });
        break;
      case 'bouquetTied': case 'lessonDone': case 'crafted':
        above(event.slot, { count: 30, colors: PARTY, speed: 1.6, up: 3, size: 0.07, life: 1.2, gravity: 4 });
        break;
      case 'gifted': case 'wishGranted': case 'heart': {
        const villager = world.villagers.find((v) => v.id === event.villager);
        const count = event.type === 'gifted' && !event.favourite ? 8 : 24;
        if (villager) this.burst(villager.x, 1.7, villager.z, { count, colors: ['#ff6b8b', '#ffb3c6', '#ffffff'], speed: 0.9, up: 2, size: 0.09, life: 1.4, gravity: 0, spread: 0.35 });
        break;
      }
      case 'ate': {
        const { x, z } = BAKE_TABLES[event.table]!;
        this.burst(x, 0.8, z, { count: 14, colors: ['#ffe9c9', '#d9924a', '#ff8fab'], speed: 0.8, up: 1.8, size: 0.06, life: 0.8, spread: 0.3 });
        break;
      }
      case 'baking': case 'bakeReady': case 'bakeTaken':
        // What is ready can be smelled outside too.
        for (const { x, z } of event.type === 'bakeReady' ? [PLACES.bakery, COUNTERS.bakery] : [COUNTERS.bakery]) this.burst(x, 1.3, z, { count: 18, colors: ['#ffffff', '#ffe9c9', '#ffc93c'], speed: 1, up: 2, size: 0.09, life: 1.2, gravity: 0.5, spread: 0.8 });
        break;
      case 'animalPainted': {
        const animal = world.animals.find((a) => a.id === event.animal);
        if (animal) this.burst(animal.x, 0.7, animal.z, { count: 24, colors: PARTY, speed: 1.4, up: 2.2, size: 0.07, life: 1, spread: 0.3 });
        break;
      }
      case 'greeted':
        above(event.slot, { count: 4, colors: ['#ff6b8b'], speed: 0.4, up: 1.5, size: 0.07, life: 0.9, gravity: 0 });
        break;
      case 'villagerArrived':
        this.partyLeft = 9;
        this.partyAt = NEW_HOMES[event.id];
        break;
    }
  }

  update(seconds: number): void {
    this.climb(seconds);
    if (this.partyLeft > 0) {
      const before = Math.floor(this.partyLeft / 0.5);
      this.partyLeft -= seconds;
      if (Math.floor(this.partyLeft / 0.5) !== before)
        this.burst(this.partyAt.x + (Math.random() - 0.5) * 6, 3.4, this.partyAt.z + 0.4, { count: 22, colors: PARTY, speed: 2.4, up: 3.4, size: 0.08, life: 2, gravity: 3.2 });
    }
    this.bits = this.bits.filter((bit) => (bit.age += seconds) < bit.life);
    this.bits.forEach((bit, i) => {
      bit.vy -= bit.gravity * seconds;
      bit.x += bit.vx * seconds;
      bit.y = Math.max(0.03, bit.y + bit.vy * seconds);
      bit.z += bit.vz * seconds;
      this.at.position.set(bit.x, bit.y, bit.z);
      this.at.scale.setScalar(bit.size * (1 - (bit.age / bit.life) ** 3));
      this.at.updateMatrix();
      this.mesh.setMatrixAt(i, this.at.matrix);
      this.mesh.setColorAt(i, bit.color);
    });
    this.mesh.count = this.bits.length;
    this.mesh.visible = this.bits.length > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
