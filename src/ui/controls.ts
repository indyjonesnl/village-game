import { TEXT } from '../data/en';
import { type Action, ACTIONS, canBind, defaultKeys, KEYBOARDS, type KeyboardId, keyName, PAD_NAMES, rebind } from '../input/bindings';
import type { Settings } from '../settings';
import { animate, el, picture, setText } from './dom';
import { icon, type IconName } from './icons';
import { MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

const PICTURES: Record<Action, IconName> = { up: 'up', down: 'down', left: 'left', right: 'right', do: 'hand', hop: 'hop', prev: 'carrot', next: 'sunflower', pause: 'pause' };

/** All keys and buttons at a glance. Choose a key and press another one to change it. */
export class ControlsScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 2);
  private readonly message = el('div', 'message');
  private waiting: { keyboard: KeyboardId; action: Action } | null = null;
  private leaving = false;

  constructor(
    private readonly settings: Settings,
    /** Asks for the next keys that are pressed, or stops asking. */
    private readonly capture: (listener: ((code: string) => void) | null) => void,
    private readonly onClose: () => void,
  ) {
    const heading = (name: IconName, text: string) => el('div', 'column', picture(icon(name)), el('span', 'label', text));
    const names = el('div', 'actions', ...ACTIONS.map((action) => el('div', 'action-name', picture(icon(PICTURES[action])), el('span', 'label', TEXT[action]))));
    const pads = el('div', 'pad-buttons', ...ACTIONS.map((action) => el('span', 'cap round', PAD_NAMES[action])));
    this.el = el(
      'div', 'panel controls',
      el('div', 'headings', el('span'), heading('controls', TEXT.player1), heading('controls', TEXT.player2), heading('pad', TEXT.controller)),
      el('div', 'table', names, this.grid.el, pads),
      this.message,
    );
    this.grid.onClick = (id) => this.choose(id);
    this.show();
  }

  private show(): void {
    const caps = ACTIONS.flatMap((action, y) =>
      KEYBOARDS.map((keyboard, x): MenuItem => {
        const waiting = this.waiting?.keyboard === keyboard && this.waiting.action === action;
        return { id: `${keyboard}:${action}`, icon: el('span', 'cap', waiting ? '?' : keyName(this.settings.keys[keyboard][action])), label: TEXT[action], enabled: true, at: { x, y } };
      }),
    );
    this.grid.setItems([
      ...caps,
      { id: 'reset', icon: 'giveBack', label: TEXT.resetKeys, enabled: true, at: { x: 0, y: ACTIONS.length } },
      { id: 'close', icon: 'back', label: TEXT.close, enabled: true, at: { x: 1, y: ACTIONS.length } },
    ]);
    if (this.waiting) this.grid.button(`${this.waiting.keyboard}:${this.waiting.action}`)!.classList.add('waiting');
    setText(this.message, this.waiting ? TEXT.pressKey : TEXT.chooseKey);
  }

  private wait(waiting: typeof this.waiting): void {
    this.waiting = waiting;
    this.capture(waiting ? (code) => this.hear(code) : null);
    this.show();
  }

  private hear(code: string): void {
    const { waiting } = this;
    if (!waiting) return;
    if (!canBind(code)) return animate(this.grid.button(`${waiting.keyboard}:${waiting.action}`)!, 'wobble');
    // Esc means "never mind", except where it is the usual key.
    if (code !== 'Escape' || waiting.action === 'pause') this.settings.setKeys(rebind(this.settings.keys, waiting.keyboard, waiting.action, code));
    this.wait(null);
  }

  private choose(id: string): void {
    if (id === 'close') {
      this.leaving = true;
      return;
    }
    if (id === 'reset') {
      this.settings.setKeys(defaultKeys());
      this.wait(null);
      return;
    }
    const [keyboard, action] = id.split(':') as [KeyboardId, Action];
    this.wait({ keyboard, action });
  }

  refresh(): void {}

  dispose(): void {
    this.capture(null);
  }

  handle(input: MenuInput): 'stay' | 'close' {
    const back = input.pressed.has('hop') || input.pressed.has('pause');
    if (this.waiting) {
      if (back) this.wait(null);
      return this.leaving ? this.leave() : 'stay';
    }
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('do')) this.choose(this.grid.current!.id);
    return back || this.leaving ? this.leave() : 'stay';
  }

  private leave(): 'close' {
    this.capture(null);
    this.onClose();
    return 'close';
  }
}
