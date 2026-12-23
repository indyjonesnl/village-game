import type { Button, DeviceId, DeviceState } from './device';

const BUTTONS: [Button, number][] = [['do', 0], ['hop', 1], ['prev', 4], ['next', 5], ['pause', 9]];
const DEAD_ZONE = 0.2;

/** Reads controllers with the standard Xbox layout. */
export class Gamepads {
  private before = new Map<DeviceId, Set<Button>>();

  constructor(private readonly getPads: () => (Gamepad | null)[]) {}

  poll(): DeviceState[] {
    const states: DeviceState[] = [];
    for (const pad of this.getPads()) if (pad?.connected) states.push(this.read(pad));
    this.before = new Map(states.map((state) => [state.id, state.held]));
    return states;
  }

  private read(pad: Gamepad): DeviceState {
    const id: DeviceId = `pad${pad.index}`;
    const isDown = (index: number) => pad.buttons[index]?.pressed ?? false;
    const held = new Set(BUTTONS.filter(([, index]) => isDown(index)).map(([button]) => button));
    const before = this.before.get(id);
    let x = pad.axes[0] ?? 0;
    let z = pad.axes[1] ?? 0;
    if (Math.hypot(x, z) < DEAD_ZONE) x = z = 0;
    x += Number(isDown(15)) - Number(isDown(14));
    z += Number(isDown(13)) - Number(isDown(12));
    const length = Math.max(1, Math.hypot(x, z));
    return { id, x: x / length, z: z / length, held, pressed: new Set([...held].filter((b) => !before?.has(b))) };
  }
}
