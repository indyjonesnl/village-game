import type { Slot } from '../sim/types';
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

/** Decides which device plays which character. */
export class InputManager {
  private readonly keyboard: Keyboard;
  private readonly gamepads: Gamepads;
  private readonly owners: [DeviceId | null, DeviceId | null] = [null, null];
  private readonly missing: [boolean, boolean] = [false, false];

  constructor(target: EventTarget, getPads: () => (Gamepad | null)[]) {
    this.keyboard = new Keyboard(target);
    this.gamepads = new Gamepads(getPads);
  }

  assign(device: DeviceId, slot: Slot): void {
    this.owners[slot] = device;
    this.missing[slot] = false;
  }

  release(slot: Slot): void {
    this.owners[slot] = null;
    this.missing[slot] = false;
  }

  /** While a name is typed, the keyboard belongs to the text field. */
  setTyping(on: boolean): void {
    this.keyboard.typing = on;
    this.keyboard.letGo();
  }

  poll(): InputFrame {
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

    const joinRequests: DeviceId[] = [];
    for (const device of devices) {
      if (this.owners.includes(device.id) || !device.pressed.has('do')) continue;
      const orphan = SLOTS.find((slot) => this.missing[slot]);
      if (orphan !== undefined) {
        this.assign(device.id, orphan);
        resumed.push(orphan);
        // This press took over the character; it should not also do something in the village.
        device.pressed.clear();
      } else if (this.owners.includes(null)) joinRequests.push(device.id);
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
}
