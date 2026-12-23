import * as THREE from 'three';
import { VILLAGER_LOOKS } from '../data/avatars';
import { PLACES } from '../data/layout';
import { HOP_TICKS } from '../sim/players';
import type { GameEvent } from '../sim/step';
import { STEPS_PER_SECOND } from '../sim/time';
import type { Avatar, Player, Villager, World } from '../sim/types';
import { type AvatarModel, buildAvatar, type Pose } from './avatar';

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

/** All moving characters: players and villagers. */
export class People {
  readonly group = new THREE.Group();
  private readonly people = new Map<string, Person>();
  private time = 0;

  onEvent(event: GameEvent): void {
    const player = (slot: number, pose: Pose, length: number) => this.act(`player${slot}`, pose, length);
    switch (event.type) {
      case 'planted': return player(event.slot, 'plant', 0.45);
      case 'watered': return player(event.slot, 'water', 0.8);
      case 'harvested': return player(event.slot, 'harvest', 0.7);
      case 'sprinklerPlaced': case 'sprinklerPicked': case 'fencePlaced': case 'fencePicked': case 'petted': case 'fed': return player(event.slot, 'plant', 0.45);
      case 'sold': case 'ideaBought': case 'animalBought': return player(event.slot, 'cheer', 0.9);
      case 'waved': case 'animalStays': case 'animalComes': return player(event.slot, 'wave', 1.1);
      case 'greeted':
        player(event.slot, 'wave', 0.9);
        return this.act(`villager-${event.villager}`, 'wave', 1.4);
      case 'gift':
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

  update(world: World, seconds: number): void {
    this.time += seconds;
    const seen = new Set<string>();
    for (const player of world.players) {
      const look = world.avatars.find((a) => a.id === player.avatarId);
      if (!look) continue;
      const key = `player${player.slot}`;
      seen.add(key);
      this.place(this.person(key, look, player), player, seconds, player.moving, player);
    }
    for (const villager of world.villagers) {
      const key = `villager-${villager.id}`;
      seen.add(key);
      const person = this.person(key, VILLAGER_LOOKS[villager.id]!, villager);
      const moving = Math.hypot(villager.x - person.x, villager.z - person.z) > 0.02;
      this.place(person, villager, seconds, moving, null);
      if (villager.id === 'child') person.model.root.scale.setScalar(0.82);
    }
    for (const [key, person] of this.people)
      if (!seen.has(key)) {
        person.model.dispose();
        this.people.delete(key);
      }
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

  private place(person: Person, at: Player | Villager, seconds: number, moving: boolean, player: Player | null): void {
    const far = Math.hypot(at.x - person.x, at.z - person.z) > JUMP_DISTANCE;
    const share = far ? 1 : 1 - Math.exp(-FOLLOW * seconds);
    person.x += (at.x - person.x) * share;
    person.z += (at.z - person.z) * share;
    const turn = at.facing - person.facing;
    person.facing += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-14 * seconds));
    const { root } = person.model;
    root.position.set(person.x, 0, person.z);
    root.rotation.y = person.facing;
    if (person.action && (person.action.age += seconds) >= person.action.length) person.action = null;
    if (player?.inBed) {
      root.position.set(PLACES.bed.x + (player.slot === 0 ? -0.22 : 0.22), 0, PLACES.bed.z);
      root.rotation.y = 0;
      person.model.setPose('sleep', this.time);
    } else if (player && player.hopTicks > 0) person.model.setPose('hop', (HOP_TICKS - player.hopTicks) / STEPS_PER_SECOND);
    else if (moving) person.model.setPose('walk', this.time);
    else if (person.action) person.model.setPose(person.action.pose, person.action.age);
    else person.model.setPose('idle', this.time + person.x);
  }
}
