import type { Button } from '../input/device';
import type { SlotInput } from '../input/manager';
import { buttonCap, el, picture } from './dom';
import { TEXT } from '../data/en';
import type { FullScreenSwitch } from '../fullscreen';
import { icon, type IconName } from './icons';

export interface MenuItem {
  id: string;
  icon: IconName | HTMLElement;
  /** Words for those who can read, and for screen readers. */
  label: string;
  enabled: boolean;
  /** Place in the grid; by default items fill rows from the left. */
  at?: { x: number; y: number };
  /** Extra things shown on the item. */
  extra?: HTMLElement;
}

type Step = -1 | 0 | 1;

/** What a menu hears from one player in one frame. */
export interface MenuInput {
  dx: Step;
  dz: Step;
  pressed: Set<Button>;
  held: Set<Button>;
  seconds: number;
}

export interface Screen {
  el: HTMLElement;
  handle(input: MenuInput): 'stay' | 'close';
  /** Called every frame while open. */
  refresh(seconds: number): void;
  dispose?(): void;
}

/** The way out of a menu, with the button that does the same. */
export const backItem = (button: string, at?: MenuItem['at']): MenuItem => ({
  id: 'back',
  icon: 'back',
  label: TEXT.back,
  enabled: true,
  at,
  extra: buttonCap('hop', button),
});

const FULL_SCREEN_TEXT = { off: TEXT.fullScreen, on: TEXT.leaveFullScreen, waiting: TEXT.touchScreen };

/** The way into and out of the full screen, for browsers that have one. */
export const fullScreenItem = (full?: FullScreenSwitch, at?: MenuItem['at']): MenuItem[] =>
  full?.possible ? [{ id: 'fullScreen', icon: full.state === 'on' ? 'smallScreen' : 'fullScreen', label: FULL_SCREEN_TEXT[full.state], enabled: true, at }] : [];

/** Keeps that item right, also when the browser itself changed the screen. */
export function showFullScreen(grid: MenuGrid, full?: FullScreenSwitch): void {
  const button = grid.button('fullScreen');
  if (!button || !full || button.getAttribute('aria-label') === FULL_SCREEN_TEXT[full.state]) return;
  button.setAttribute('aria-label', FULL_SCREEN_TEXT[full.state]);
  button.querySelector('.label')!.textContent = FULL_SCREEN_TEXT[full.state];
  button.querySelector('.icon')!.replaceWith(picture(icon(full.state === 'on' ? 'smallScreen' : 'fullScreen')));
}

/** Many things need smaller pictures and more columns. */
export function makeRoom(panel: HTMLElement, grid: MenuGrid, count: number, compactFrom: number): void {
  const crowded = count > 24;
  panel.classList.toggle('compact', count >= compactFrom);
  panel.classList.toggle('crowded', crowded);
  grid.columns = crowded ? 7 : count >= compactFrom ? 5 : 4;
}

const FIRST_REPEAT = 0.4;
const NEXT_REPEAT = 0.2;

/** Turns a held stick into separate steps. */
export class StickSteps {
  private dx: Step = 0;
  private dz: Step = 0;
  private wait = 0;

  read(input: SlotInput, seconds: number): MenuInput {
    let dx: Step = 0;
    let dz: Step = 0;
    if (Math.abs(input.x) >= Math.abs(input.z)) dx = Math.abs(input.x) > 0.5 ? (Math.sign(input.x) as Step) : 0;
    else dz = Math.abs(input.z) > 0.5 ? (Math.sign(input.z) as Step) : 0;
    const same = dx === this.dx && dz === this.dz;
    this.dx = dx;
    this.dz = dz;
    this.wait = same ? this.wait - seconds : FIRST_REPEAT;
    const fire = (dx !== 0 || dz !== 0) && (!same || this.wait <= 0);
    if (same && fire) this.wait = NEXT_REPEAT;
    return { dx: fire ? dx : 0, dz: fire ? dz : 0, pressed: input.pressed, held: input.held, seconds };
  }
}

const HOLD_SECONDS = 0.5;
const NEXT_SECONDS = 0.12;

/** One press does one thing; holding the button goes on doing it. */
export class HoldRepeat {
  private wait = HOLD_SECONDS;

  /** Whether the chosen thing should happen now. Only some things may be repeated. */
  fires(input: MenuInput, repeats: boolean): boolean {
    const pressed = input.pressed.has('do');
    if (pressed || !repeats || !input.held.has('do') || input.dx || input.dz) {
      this.wait = HOLD_SECONDS;
      return pressed;
    }
    this.wait -= input.seconds;
    if (this.wait > 0) return false;
    this.wait = NEXT_SECONDS;
    return true;
  }
}

/** A set of large picture buttons, one of which is selected. */
export class MenuGrid {
  readonly el = el('div', 'grid');
  onClick: (id: string) => void = () => {};
  private buttons: HTMLElement[] = [];
  private index = 0;
  private items: MenuItem[] = [];

  constructor(items: MenuItem[], public columns: number) {
    this.setItems(items);
  }

  get selected(): number {
    return this.index;
  }

  get current(): MenuItem | undefined {
    return this.items[this.index];
  }

  private place(index: number): { x: number; y: number } {
    return this.items[index]!.at ?? { x: index % this.columns, y: Math.floor(index / this.columns) };
  }

  /** Goes to the nearest item in that direction; at the edge it stays. */
  move(dx: Step, dz: Step): void {
    if ((dx === 0 && dz === 0) || this.items.length === 0) return;
    const from = this.place(this.index);
    let best = -1;
    let bestScore = Infinity;
    this.items.forEach((_, i) => {
      const to = this.place(i);
      const ahead = (to.x - from.x) * dx + (to.y - from.y) * dz;
      const aside = Math.abs((to.x - from.x) * dz) + Math.abs((to.y - from.y) * dx);
      if (ahead <= 0 || (dx !== 0 && aside > 0.5)) return;
      const score = ahead + aside * 0.5;
      if (score < bestScore) [best, bestScore] = [i, score];
    });
    if (best >= 0) this.select(best);
  }

  select(index: number): void {
    this.index = Math.max(0, Math.min(index, this.items.length - 1));
    this.buttons.forEach((button, i) => button.classList.toggle('selected', i === this.index));
    // Very full menus scroll along; not every browser-like test page can.
    this.buttons[this.index]?.scrollIntoView?.({ block: 'nearest' });
  }

  button(id: string): HTMLElement | undefined {
    return this.buttons[this.items.findIndex((item) => item.id === id)];
  }

  /** Replaces the items and keeps the same one selected when it is still there. */
  setItems(items: MenuItem[]): void {
    const id = this.current?.id;
    this.items = items;
    this.buttons = items.map((item, i) => {
      const image = typeof item.icon === 'string' ? picture(icon(item.icon)) : item.icon;
      const button = el('div', `item${item.enabled ? '' : ' off'}`, image, item.extra ?? null, el('span', 'label', item.label));
      button.dataset.id = item.id;
      button.setAttribute('role', 'button');
      button.setAttribute('aria-label', item.label);
      if (item.at) Object.assign(button.style, { gridColumn: `${item.at.x * 2 + 1} / span 2`, gridRow: String(item.at.y + 1) });
      button.addEventListener('click', () => {
        this.select(i);
        this.onClick(item.id);
      });
      return button;
    });
    if (!items.some((item) => item.at)) this.el.style.gridTemplateColumns = `repeat(${Math.min(this.columns, items.length)}, auto)`;
    this.el.replaceChildren(...this.buttons);
    const kept = items.findIndex((item) => item.id === id);
    this.select(kept >= 0 ? kept : this.index);
  }
}
