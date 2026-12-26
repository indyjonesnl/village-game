import * as THREE from 'three';
import { VILLAGER_LOOKS } from '../data/avatars';
import { INSECTS } from '../data/finds';
import { PLACES } from '../data/layout';
import { HOP_TICKS } from '../sim/players';
import type { GameEvent } from '../sim/step';
import { regionOf } from '../sim/regions';
import { STOOL } from './interiors';
import { festivalOf } from '../sim/seasons';
import { inSpring } from '../sim/snow';
import { STOP_DISTANCE } from '../sim/villagers';
import { STEPS_PER_SECOND } from '../sim/time';
import { decoById, seatPlace } from '../sim/decorations';
import type { Avatar, DecoKind, Player, Villager, World } from '../sim/types';
import { type AvatarModel, buildAvatar, HIP, type Pose } from './avatar';
import { seatHeight, swingAngle } from './decorations';

interface Person {
  model: AvatarModel;
  look: string;
  x: number;
  z: number;
  facing: number;
  moving: boolean;
  action: { pose: Pose; age: number; length: number } | null;
}

/** Positions follow the rules smoothly at this rate per second. */
const FOLLOW = 18;
const JUMP_DISTANCE = 3;
const SEAT_ON_SLEDGE = 0.34 - HIP + 0.12;

/** All moving characters: players and villagers. */
export class People {
  readonly group = new THREE.Group();
  private readonly people = new Map<string, Person>();
  private time = 0;

  onEvent(event: GameEvent): void {
    const player = (slot: number, pose: Pose, length: number) => this.act(`player${slot}`, pose, length);
    switch (event.type) {
      case 'flowerPlanted': case 'flowerTaken': return player(event.slot, 'plant', 0.45);
      case 'flowersWatered': return player(event.slot, 'water', 0.8);
      case 'flowerPicked': return player(event.slot, 'harvest', 0.7);
      case 'bouquetTied': case 'lessonDone': return player(event.slot, 'cheer', 0.9);
      case 'planted': return player(event.slot, 'plant', 0.45);
      case 'watered': return player(event.slot, 'water', 0.8);
      case 'harvested': return player(event.slot, 'harvest', 0.7);
      case 'sprinklerPlaced': case 'sprinklerPicked': case 'fencePlaced': case 'fencePicked': case 'decoPlaced': case 'decoTaken': case 'petted': case 'fed': return player(event.slot, 'plant', 0.45);
      case 'sold': case 'ideaBought': case 'animalBought': return player(event.slot, 'cheer', 0.9);
      case 'waved': case 'animalStays': case 'animalComes': return player(event.slot, 'wave', 1.1);
      case 'greeted':
        player(event.slot, 'wave', 0.9);
        return this.act(`villager-${event.villager}`, 'wave', 1.4);
      case 'gifted': case 'wishGranted':
        player(event.slot, 'plant', 0.45);
        return this.act(`villager-${event.villager}`, 'cheer', 1.8);
      case 'played': case 'hugged': case 'restyled': case 'farmGrown': return player(event.slot, 'cheer', 0.9);
      case 'switched': return player(event.slot, 'plant', 0.45);
      case 'cartCame': return player(event.slot, 'wave', 1.1);
      case 'baking': case 'bakeTaken': case 'crafted': case 'ate': return player(event.slot, 'cheer', 0.9);
      case 'netMissed': case 'knocked': case 'mined': return player(event.slot, 'swing', 0.5);
      case 'found':
        if (event.id in INSECTS && !event.first && !event.golden) return player(event.slot, 'swing', 0.5);
        return player(event.slot, event.first || event.golden ? 'cheer' : 'harvest', event.first || event.golden ? 1.4 : 0.7);
      case 'snowballStuck': case 'wildFed': case 'wildPetted': return player(event.slot, 'plant', 0.45);
      case 'snowmanMade': case 'animalJoined': case 'slid': return player(event.slot, 'cheer', 1.4);
      case 'wildWish': return player(event.slot, 'wave', 0.9);
      case 'admired': return player(event.slot, 'wave', 0.7);
      case 'donated': case 'donations': return player(event.slot, 'cheer', 0.9);
      case 'soupAdded': case 'hung': return player(event.slot, 'plant', 0.45);
      case 'rocket': case 'soupEaten': return player(event.slot, 'cheer', 1);
      case 'eggFound': return player(event.slot, 'harvest', 0.7);
      case 'parcelOpened': return player(event.slot, 'cheer', 1.4);
      case 'gift': case 'allEggs':
        player(0, 'cheer', 2);
        return player(1, 'cheer', 2);
    }
  }

  /** Makes every villager do something at once. */
  everyVillager(pose: Pose, seconds: number): void {
    for (const key of this.people.keys()) if (key.startsWith('villager-')) this.act(key, pose, seconds);
  }

  position(key: string): THREE.Vector3 | null {
    return this.people.get(key)?.model.root.position ?? null;
  }

  /** The end of someone's fishing rod. */
  rodTip(slot: number): THREE.Vector3 | null {
    const tip = this.people.get(`player${slot}`)?.model.root.getObjectByName('rodTip');
    return tip?.getWorldPosition(new THREE.Vector3()) ?? null;
  }

  update(world: World, time: number, seconds: number): void {
    this.time = time;
    const seen = new Set<string>();
    for (const player of world.players) {
      const look = world.avatars.find((a) => a.id === player.avatarId);
      if (!look) continue;
      const key = `player${player.slot}`;
      seen.add(key);
      this.place(this.person(key, look, player), player, seconds, player.moving, player, this.seat(world, player));
    }
    const party = festivalOf(world) !== null;
    for (const villager of world.villagers) {
      const key = `villager-${villager.id}`;
      seen.add(key);
      const usual = VILLAGER_LOOKS[villager.id]!;
      const person = this.person(key, party ? { ...usual, hat: 'partyHat' } : usual, villager);
      const moving = Math.hypot(villager.x - person.x, villager.z - person.z) > 0.02;
      const { visit } = villager;
      const atDesk = (visit?.as === 'pupil' || (visit?.as === 'guest' && visit.place === 'bakery')) && villager.x === visit.x && villager.z === visit.z;
      this.place(person, villager, seconds, moving, null, atDesk ? { kind: 'chair', height: STOOL } : this.seat(world, villager));
      if (visit?.place === 'workshop' && visit.as === 'host') {
        // The smith hammers away until a child comes close.
        person.model.showTool('hammer');
        const working = villager.x === visit.x && villager.z === visit.z && !world.players.some((p) => Math.hypot(p.x - villager.x, p.z - villager.z) < STOP_DISTANCE);
        if (working && !person.action) person.action = { pose: 'swing', age: 0, length: 0.8 };
      }
      if (villager.id === 'child') person.model.root.scale.setScalar(0.82);
    }
    for (const [key, person] of this.people)
      if (!seen.has(key)) {
        person.model.dispose();
        this.people.delete(key);
      }
  }

  /** The seat someone is really on; villagers still walking towards one are not. */
  private seat(world: World, person: Player | Villager): { kind: DecoKind; height: number } | null {
    const at = person.seat && seatPlace(world, person.seat);
    if (!person.seat || !at || at.x !== person.x || at.z !== person.z) return null;
    const { kind } = decoById(world, person.seat.id)!;
    return { kind, height: seatHeight(kind, person.seat.spot) };
  }

  private act(key: string, pose: Pose, length: number): void {
    const person = this.people.get(key);
    if (person) person.action = { pose, age: 0, length };
  }

  private person(key: string, avatar: Avatar, at: Player | Villager): Person {
    const look = JSON.stringify(avatar);
    const known = this.people.get(key);
    if (known?.look === look) return known;
    known?.model.dispose();
    const model = buildAvatar(avatar);
    this.group.add(model.root);
    const person: Person = known
      ? { ...known, model, look }
      : { model, look, x: at.x, z: at.z, facing: at.facing, moving: false, action: null };
    this.people.set(key, person);
    return person;
  }

  private place(person: Person, at: Player | Villager, seconds: number, moving: boolean, player: Player | null, seat: { kind: DecoKind; height: number } | null): void {
    const far = Math.hypot(at.x - person.x, at.z - person.z) > JUMP_DISTANCE;
    const share = far ? 1 : 1 - Math.exp(-FOLLOW * seconds);
    person.x += (at.x - person.x) * share;
    person.z += (at.z - person.z) * share;
    const turn = at.facing - person.facing;
    person.facing += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-14 * seconds));
    const { root } = person.model;
    root.position.set(person.x, 0, person.z);
    root.rotation.set(0, person.facing, 0);
    const bathing = !seat && inSpring(person.x, person.z);
    if (bathing) root.position.y = moving ? -0.22 : -0.46;
    const free = player && !player.inBed && !seat;
    person.model.showTool(free && (player.held === 'net' || player.held === 'pickaxe') ? player.held : null);
    if (person.action && (person.action.age += seconds) >= person.action.length) person.action = null;
    if (seat) {
      const lift = seat.height - HIP + 0.12;
      const lean = seat.kind === 'swing' ? swingAngle(this.time) : 0;
      // Seats hang 1.4 metres below the beam of a swing.
      root.position.x += Math.sin(at.facing) * Math.sin(-lean) * 1.4;
      root.position.z += Math.cos(at.facing) * Math.sin(-lean) * 1.4;
      root.position.y = lift + (1 - Math.cos(lean)) * 1.4;
      if (person.action) person.action = null;
      person.model.setPose('sit', this.time);
    } else if (player?.sledge) {
      // Little jumps over the snow, higher after a press.
      const hop = Math.sin((player.hopTicks / HOP_TICKS) * Math.PI) * 0.8;
      root.position.y = SEAT_ON_SLEDGE + hop;
      root.rotation.z = -player.sledge.leanX * 0.15;
      person.model.setPose('sit', this.time);
    } else if (player?.inBed) {
      const bed = player.bedAt ?? { ...PLACES.bed, turn: 0 };
      root.position.set(bed.x, 0, bed.z);
      root.rotation.y = (bed.turn * Math.PI) / 2;
      person.model.setPose('sleep', this.time);
    } else if (player && player.hopTicks > 0) person.model.setPose('hop', (HOP_TICKS - player.hopTicks) / STEPS_PER_SECOND);
    else if (regionOf(person.x) === 'reef' && !person.action) person.model.setPose(moving ? 'swim' : 'float', this.time);
    else if (moving) person.model.setPose('walk', this.time);
    else if (player?.line) person.model.setPose('fish', player.line.age / STEPS_PER_SECOND);
    else if (bathing) person.model.setPose('sit', this.time);
    else if (person.action) person.model.setPose(person.action.pose, person.action.age);
    else person.model.setPose('idle', this.time + person.x);
  }
}
