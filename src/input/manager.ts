import type { Slot } from '../sim/types';
import type { Keys } from './bindings';
import type { Button, DeviceId, DeviceState } from './device';
import { Gamepads } from './gamepad';
import { Keyboard } from './keyboard';

export interface SlotInput {
  device: DeviceId | null;
  connected: boolean;
  x: number;
  z: number;
  pressed: Set<Button>;
  held: Set<Button>;
}

export interface InputFrame {
  slots: [SlotInput, SlotInput];
  /** Everything plugged in, whether or not it has joined. */
  devices: DeviceState[];
  joinRequests: DeviceId[];
  lost: Slot[];
  resumed: Slot[];
}

const SLOTS: Slot[] = [0, 1];
/** Some computers show one controller twice; its two halves press within this time of each other. */
const TWIN_MS = 40;
/** After this long without a touch, a device may make room for a controller that wants to play. */
const IDLE_MS = 30_000;

/** Someone who plays alone and puts one device down for this long may pick up another. */
const SWITCH_MS = 5000;
const CHOOSING_MS = 2000;
/** Keys count as picked up when held this long: some controllers type a little too. */
const KEYS_MS = 100;

const isPad = (id: DeviceId) => id.startsWith('pad');
const inUse = (device: DeviceState) => device.x !== 0 || device.z !== 0 || device.held.size > 0 || device.pressed.size > 0;
/** Clearly on purpose, unlike a worn stick that never quite rests. */
const handled = (device: DeviceState) => Math.hypot(device.x, device.z) > 0.5 || device.held.size > 0 || device.pressed.size > 0;
/** Presses that mean "I want to play too". */
const asks = (device: DeviceState) => device.pressed.has('do') || (isPad(device.id) && device.pressed.has('pause'));

/** Decides which device plays which character. */
export class InputManager {
  /** Who plays without anyone beside them, and whether they still have to choose a character. */
  alone: { slot: Slot; choosing: boolean } | null = null;
  private readonly keyboard: Keyboard;
  private readonly gamepads: Gamepads;
  private readonly owners: [DeviceId | null, DeviceId | null] = [null, null];
  private readonly missing: [boolean, boolean] = [false, false];
  /** Characters waiting for the first device that does something. */
  private readonly expected: [boolean, boolean] = [false, false];
  private readonly lastUsed = new Map<DeviceId, number>();
  private readonly handledSince = new Map<DeviceId, number>();
  private readonly lastAsked = new Map<DeviceId, number>();
  /** Controllers that asked to play, until it is clear that they are not a twin. */
  private readonly asking = new Map<DeviceId, number>();

  constructor(target: EventTarget, getPads: () => (Gamepad | null)[], keys?: () => Keys) {
    this.keyboard = new Keyboard(target, keys);
    this.gamepads = new Gamepads(getPads);
  }

  assign(device: DeviceId, slot: Slot): void {
    this.owners[slot] = device;
    this.missing[slot] = false;
    this.expected[slot] = false;
    this.lastUsed.delete(device);
  }

  /** The first device that does something gets this character, such as after a start with the mouse. */
  expect(slot: Slot): void {
    this.release(slot);
    this.expected[slot] = true;
  }

  release(slot: Slot): void {
    this.owners[slot] = null;
    this.missing[slot] = false;
    this.expected[slot] = false;
  }

  /** While a name is typed, the keyboard belongs to the text field. */
  setTyping(on: boolean): void {
    this.keyboard.typing = on;
    this.keyboard.letGo();
  }

  /** The next usable keys go to this listener instead of the game, until it is taken away with null. */
  captureKey(listener: ((code: string) => void) | null): void {
    this.keyboard.capture(listener);
  }

  deviceOf(slot: Slot): DeviceId | null {
    return this.owners[slot];
  }

  poll(nowMs = performance.now()): InputFrame {
    const devices = [...this.keyboard.poll(), ...this.gamepads.poll()];
    const byId = new Map(devices.map((device) => [device.id, device]));
    const lost: Slot[] = [];
    const resumed: Slot[] = [];
    for (const slot of SLOTS) {
      const owner = this.owners[slot];
      const gone = owner !== null && !byId.has(owner);
      if (gone && !this.missing[slot]) lost.push(slot);
      if (!gone && this.missing[slot]) resumed.push(slot);
      this.missing[slot] = gone;
    }

    for (const device of devices) {
      if (inUse(device) || !this.lastUsed.has(device.id)) this.lastUsed.set(device.id, nowMs);
      if (!handled(device)) this.handledSince.delete(device.id);
      else if (!this.handledSince.has(device.id)) this.handledSince.set(device.id, nowMs);
      if (asks(device)) this.lastAsked.set(device.id, nowMs);
    }
    for (const slot of SLOTS) {
      const first = this.expected[slot] && [...devices].reverse().find((device) => handled(device) && !this.owners.includes(device.id));
      if (first) this.assign(first.id, slot);
    }
    this.switchDevice(devices, nowMs);

    const joinRequests: DeviceId[] = [];
    for (const device of devices) {
      if (this.owners.includes(device.id) || !this.wantsToPlay(device, nowMs)) continue;
      const orphan = SLOTS.find((slot) => this.missing[slot]);
      if (orphan !== undefined) {
        this.assign(device.id, orphan);
        resumed.push(orphan);
        // This press took over the character; it should not also do something in the village.
        device.pressed.clear();
      } else if (this.owners.includes(null)) joinRequests.push(device.id);
      else if (isPad(device.id)) {
        const idle = this.idleSlot(nowMs);
        if (idle === undefined) continue;
        this.assign(device.id, idle);
        device.pressed.clear();
      }
    }

    const read = (slot: Slot): SlotInput => {
      const device = this.owners[slot];
      const state = device === null ? undefined : byId.get(device);
      return {
        device,
        connected: state !== undefined,
        x: state?.x ?? 0,
        z: state?.z ?? 0,
        pressed: state?.pressed ?? new Set(),
        held: state?.held ?? new Set(),
      };
    };
    return { slots: [read(0), read(1)], devices, joinRequests, lost, resumed };
  }

  /** Whoever plays alone goes on with the device they picked up last, so the labels fit what is in their hands. */
  private switchDevice(devices: DeviceState[], nowMs: number): void {
    const owner = this.alone && this.owners[this.alone.slot];
    if (!this.alone || !owner) return;
    const { slot, choosing } = this.alone;
    const toPad = choosing && !isPad(owner);
    const idle = nowMs - (this.lastUsed.get(owner) ?? nowMs);
    const next = [...devices].reverse().find((device) => {
      if (device.id === owner || !handled(device)) return false;
      if (toPad && isPad(device.id)) return idle >= CHOOSING_MS;
      // Do means "I want to play too", so that is left to the second player.
      if (idle < SWITCH_MS || device.held.has('do') || asks(device)) return false;
      return isPad(device.id) || nowMs - this.handledSince.get(device.id)! >= KEYS_MS;
    });
    if (next) this.assign(next.id, slot);
  }

  /** Beside someone who plays already, another device has to wait a moment, to see whether they press as one. */
  private wantsToPlay(device: DeviceState, nowMs: number): boolean {
    // Two players on one keyboard are never a twin.
    const others = this.owners.filter((owner, slot): owner is DeviceId => owner !== null && !this.missing[slot] && (isPad(owner) || isPad(device.id)));
    if (others.length === 0) return asks(device);
    if (asks(device)) this.asking.set(device.id, nowMs);
    const since = this.asking.get(device.id);
    if (since === undefined) return false;
    const twin = others.find((id) => Math.abs((this.lastAsked.get(id) ?? -Infinity) - since) <= TWIN_MS);
    if (!twin && nowMs - since < TWIN_MS) return false;
    this.asking.delete(device.id);
    if (twin && !isPad(twin)) this.assign(device.id, this.owners.indexOf(twin) as Slot);
    return !twin;
  }

  /** Whose device nobody has touched for a while, keyboards first. */
  private idleSlot(nowMs: number): Slot | undefined {
    const usedAt = (slot: Slot) => this.lastUsed.get(this.owners[slot]!) ?? nowMs;
    return SLOTS.filter((slot) => nowMs - usedAt(slot) >= IDLE_MS).sort(
      (a, b) => Number(isPad(this.owners[a]!)) - Number(isPad(this.owners[b]!)) || usedAt(a) - usedAt(b),
    )[0];
  }
}
