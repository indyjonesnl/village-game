import { TEXT } from '../data/en';
import { FIND_IDS, FISH, MUSEUM_PRESENTS } from '../data/finds';
import type { Command } from '../sim/step';
import type { FindId, FishId, Slot, World } from '../sim/types';
import { animate, el, picture } from './dom';
import { icon } from './icons';
import { backItem, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

/** The album of the museum: what is still missing, what can be given, and what is on show. */
export class MuseumScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 7);
  private readonly detail = el('div', 'detail');
  private shown = '';
  private leaving = false;

  constructor(
    private readonly world: () => World,
    private readonly send: (command: Command) => void,
    private readonly slot: Slot,
    private readonly backButton: () => string = () => '',
  ) {
    this.el = el('div', 'panel museum compact', el('div', 'heading', picture(icon('museum')), this.detail), this.grid.el);
    this.grid.onClick = (id) => this.choose(id);
    this.refresh();
    this.grid.select(Math.max(0, FIND_IDS.findIndex((id) => this.canGive(id))));
  }

  private canGive(id: FindId): boolean {
    const { found, given } = this.world();
    return found.includes(id) && !given.includes(id);
  }

  private item(id: FindId): MenuItem {
    const { found, given } = this.world();
    const known = found.includes(id);
    // A hint for what is missing: some fish only come by day, others only at night.
    const { when } = FISH[id as FishId] ?? {};
    const mark = given.includes(id) ? 'tick' : known ? 'present' : when === 'day' ? 'sun' : when === 'night' ? 'moon' : null;
    return { id, icon: picture(icon(id), known ? 'icon' : 'icon dark'), label: known ? TEXT[id] : '?', enabled: true, extra: mark ? picture(icon(mark), 'icon gives') : el('span', 'gives') };
  }

  refresh(): void {
    const { found, given } = this.world();
    const state = JSON.stringify([found, given]);
    if (state === this.shown) return;
    this.shown = state;
    this.grid.setItems([...FIND_IDS.map((id) => this.item(id)), backItem(this.backButton())]);
    for (const id of FIND_IDS) this.grid.button(id)!.classList.toggle('on', given.includes(id));
    const next = MUSEUM_PRESENTS.find((present) => present.count > given.length);
    this.detail.replaceChildren(
      ...(next ? [picture(icon('present')), el('span', 'number', `${given.length}/${next.count}`), el('span', 'label', TEXT.untilPresent)] : [picture(icon('goldenFish')), el('span', 'number good', `${given.length}`)]),
    );
  }

  private choose(id: string): void {
    if (id === 'back') this.leaving = true;
    else if (this.canGive(id as FindId)) this.send({ type: 'donate', slot: this.slot, id: id as FindId });
    else animate(this.grid.button(id)!, 'wobble');
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (this.leaving || input.pressed.has('hop')) return 'close';
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('do')) this.choose(this.grid.current!.id);
    if (!this.leaving) this.refresh();
    return this.leaving ? 'close' : 'stay';
  }
}
