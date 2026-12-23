import type { Button, DeviceState } from './device';

type Action = Button | 'up' | 'down' | 'left' | 'right';
type KeyboardId = 'keysA' | 'keysB';

const KEYS: Record<KeyboardId, Record<string, Action>> = {
  keysA: {
    KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
    KeyE: 'do', Space: 'hop', KeyQ: 'prev', KeyR: 'next', Escape: 'pause',
  },
  keysB: {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    Enter: 'do', ShiftRight: 'hop', Comma: 'prev', Period: 'next', Escape: 'pause',
  },
};
const BUTTONS: Button[] = ['do', 'hop', 'prev', 'next', 'pause'];

/** Two players on one keyboard. */
export class Keyboard {
  typing = false;
  private down = new Set<string>();
  private tapped = new Set<string>();

  constructor(target: EventTarget) {
    target.addEventListener('keydown', (event) => this.onKey(event as KeyboardEvent, true));
    target.addEventListener('keyup', (event) => this.onKey(event as KeyboardEvent, false));
    target.addEventListener('blur', () => this.letGo());
  }

  letGo(): void {
    this.down.clear();
    this.tapped.clear();
  }

  poll(): DeviceState[] {
    const states = (Object.keys(KEYS) as KeyboardId[]).map((id) => this.read(id));
    this.tapped.clear();
    return states;
  }

  private onKey(event: KeyboardEvent, down: boolean): void {
    const { code } = event;
    if (!down) this.down.delete(code);
    if (this.typing || !(code in KEYS.keysA || code in KEYS.keysB)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (!down || event.repeat) return;
    this.down.add(code);
    this.tapped.add(code);
  }

  private read(id: KeyboardId): DeviceState {
    const active = (codes: Set<string>) => new Set([...codes].map((code) => KEYS[id][code]));
    const down = active(this.down);
    const tapped = active(this.tapped);
    const going = (action: Action) => Number(down.has(action) || tapped.has(action));
    const x = going('right') - going('left');
    const z = going('down') - going('up');
    const length = Math.max(1, Math.hypot(x, z));
    return {
      id,
      x: x / length,
      z: z / length,
      pressed: new Set(BUTTONS.filter((b) => tapped.has(b))),
      held: new Set(BUTTONS.filter((b) => down.has(b))),
    };
  }
}
