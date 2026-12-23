import { type Action, canBind, defaultKeys, KEYBOARDS, type KeyboardId, type Keys } from './bindings';
import type { Button, DeviceState } from './device';

const BUTTONS: Button[] = ['do', 'hop', 'prev', 'next', 'pause'];

/** Two players on one keyboard. */
export class Keyboard {
  typing = false;
  private listener: ((code: string) => void) | null = null;
  private down = new Set<string>();
  private tapped = new Set<string>();

  constructor(target: EventTarget, private readonly keys: () => Keys = defaultKeys) {
    target.addEventListener('keydown', (event) => this.onKey(event as KeyboardEvent, true));
    target.addEventListener('keyup', (event) => this.onKey(event as KeyboardEvent, false));
    target.addEventListener('blur', () => this.letGo());
  }

  /** While someone listens, keys go there and do nothing in the game. */
  capture(listener: ((code: string) => void) | null): void {
    this.listener = listener;
    this.letGo();
  }

  letGo(): void {
    this.down.clear();
    this.tapped.clear();
  }

  poll(): DeviceState[] {
    const states = KEYBOARDS.map((id) => this.read(id));
    this.tapped.clear();
    return states;
  }

  private onKey(event: KeyboardEvent, down: boolean): void {
    const { code } = event;
    if (!down) this.down.delete(code);
    if (this.typing || !(this.listener ? canBind(code) : this.isUsed(code))) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (!down || event.repeat) return;
    if (this.listener) {
      this.listener(code);
      return;
    }
    this.down.add(code);
    this.tapped.add(code);
  }

  private isUsed(code: string): boolean {
    return KEYBOARDS.some((id) => Object.values(this.keys()[id]).includes(code));
  }

  private read(id: KeyboardId): DeviceState {
    const keys = this.keys()[id];
    const down = (action: Action) => this.down.has(keys[action]);
    const tapped = (action: Action) => this.tapped.has(keys[action]);
    const going = (action: Action) => Number(down(action) || tapped(action));
    const x = going('right') - going('left');
    const z = going('down') - going('up');
    const length = Math.max(1, Math.hypot(x, z));
    return {
      id,
      x: x / length,
      z: z / length,
      pressed: new Set(BUTTONS.filter(tapped)),
      held: new Set(BUTTONS.filter(down)),
    };
  }
}
