import { TEXT } from '../data/en';
import type { FullScreenSwitch } from '../fullscreen';
import { SAVE_SLOTS, type SaveSlot, type SlotInfo } from '../save/store';
import { animate, el, picture, pressDo } from './dom';
import { icon } from './icons';
import { fullScreenItem, MenuGrid, type MenuInput, showFullScreen, type Screen } from './menu';

const PARENT_HOLD_SECONDS = 3;

/** Three villages to choose from, and a door for parents that small hands do not open by accident. */
export class TitleScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid: MenuGrid;
  private readonly ring = el('div', 'fill');
  private heldFor = 0;
  private opened = false;

  constructor(
    private readonly slots: SlotInfo[],
    private readonly onPick: (pick: SaveSlot | 'parents' | 'controls') => void,
    private readonly full?: FullScreenSwitch,
  ) {
    this.grid = new MenuGrid(
      [
        ...SAVE_SLOTS.map((slot) => {
          const info = this.info(slot);
          let image: HTMLElement = picture(icon(info ? 'home' : 'plus'));
          if (info?.state === 'damaged') image = picture(icon('sad'));
          else if (info?.picture) image = Object.assign(el('img', 'photo'), { src: info.picture, alt: '' });
          const label = info ? (info.state === 'ok' ? TEXT.village : TEXT.sleepingVillage) : TEXT.newVillage;
          return { id: String(slot), icon: image, label, enabled: info?.state !== 'damaged', at: { x: slot, y: 0 } };
        }),
        ...fullScreenItem(full, { x: 0, y: 1 }),
        { id: 'parents', icon: 'gear', label: TEXT.parents, enabled: true, at: { x: 1, y: 1 }, extra: el('div', 'bar', this.ring) },
        { id: 'controls', icon: 'controls', label: TEXT.controls, enabled: true, at: { x: 2, y: 1 } },
      ],
      3,
    );
    const newest = slots.filter((s) => s.state === 'ok').sort((a, b) => b.savedAt - a.savedAt)[0];
    this.grid.select(newest?.slot ?? SAVE_SLOTS.find((slot) => !this.info(slot)) ?? 0);
    this.grid.onClick = (id) => (id === 'parents' ? this.onPick(id) : this.pick(id));
    this.el = el('div', 'panel title', this.grid.el, pressDo('press-do', TEXT.toPlay));
  }

  private info(slot: SaveSlot): SlotInfo | undefined {
    return this.slots.find((s) => s.slot === slot);
  }

  private pick(id: string): void {
    if (id === 'controls') return this.onPick(id);
    if (id === 'fullScreen') return void this.full?.toggle();
    const slot = Number(id) as SaveSlot;
    if (this.info(slot)?.state === 'damaged') animate(this.grid.button(id)!, 'wobble');
    else this.onPick(slot);
  }

  refresh(): void {
    showFullScreen(this.grid, this.full);
    this.ring.style.width = `${Math.min(1, this.heldFor / PARENT_HOLD_SECONDS) * 100}%`;
  }

  handle(input: MenuInput): 'stay' | 'close' {
    this.grid.move(input.dx, input.dz);
    const { id } = this.grid.current!;
    if (id !== 'parents') {
      this.heldFor = 0;
      if (input.pressed.has('do')) this.pick(id);
      return 'stay';
    }
    this.heldFor = input.held.has('do') ? this.heldFor + input.seconds : 0;
    if (this.heldFor >= PARENT_HOLD_SECONDS && !this.opened) {
      this.opened = true;
      this.onPick('parents');
    }
    return 'stay';
  }
}
