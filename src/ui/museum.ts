import { TEXT, type TextKey } from '../data/en';
import { CRYSTAL_IDS, FIND_IDS, FISH, FISH_IDS, FOSSIL_IDS, GEM_IDS, INSECT_IDS, INSECTS, MUSEUM_PRESENTS, SEA_IDS, SHELL_IDS } from '../data/finds';
import type { Command } from '../sim/step';
import type { FindId, FishId, InsectId, Slot, World } from '../sim/types';
import { animate, el, picture } from './dom';
import { icon, type IconName } from './icons';
import { backItem, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

const COLUMNS = 7;
const PAGES: { ids: FindId[]; icon: IconName; label: TextKey }[] = [
  { ids: [...FISH_IDS.filter((id) => FISH[id].water !== 'ice'), ...SHELL_IDS], icon: 'clownfish', label: 'waterFinds' },
  { ids: INSECT_IDS, icon: 'monarch', label: 'insectFinds' },
  { ids: [...GEM_IDS, ...FOSSIL_IDS], icon: 'amethyst', label: 'rockFinds' },
  { ids: [...FISH_IDS.filter((id) => FISH[id].water === 'ice'), ...CRYSTAL_IDS], icon: 'starFlake', label: 'snowFinds' },
  { ids: SEA_IDS, icon: 'pearl', label: 'islandFinds' },
];

/** The album of the museum: what is still missing, what can be given, and what is on show. */
export class MuseumScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], COLUMNS);
  private readonly detail = el('div', 'detail');
  private page = 0;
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
    const first = FIND_IDS.find((id) => this.canGive(id));
    if (first) this.page = PAGES.findIndex(({ ids }) => ids.includes(first));
    this.refresh();
    this.grid.select(first ? PAGES[this.page]!.ids.indexOf(first) : 0);
  }

  private canGive(id: FindId): boolean {
    const { found, given } = this.world();
    return found.includes(id) && !given.includes(id);
  }

  private item(id: FindId, index: number): MenuItem {
    const { found, given } = this.world();
    const known = found.includes(id);
    // A hint for what is missing: some only come by day, others only at night.
    const { when } = FISH[id as FishId] ?? INSECTS[id as InsectId] ?? {};
    const mark = given.includes(id) ? 'tick' : known ? 'present' : when === 'day' ? 'sun' : when === 'night' ? 'moon' : null;
    return { id, icon: picture(icon(id), known ? 'icon' : 'icon dark'), label: known ? TEXT[id] : '?', enabled: true, at: { x: index % COLUMNS, y: Math.floor(index / COLUMNS) }, extra: mark ? picture(icon(mark), 'icon gives') : el('span', 'gives') };
  }

  private tab({ ids, icon: name, label }: (typeof PAGES)[number], index: number, y: number): MenuItem {
    const mark = index !== this.page && ids.some((id) => this.canGive(id)) ? picture(icon('present'), 'icon gives') : el('span', 'gives');
    return { id: `page${index}`, icon: name, label: TEXT[label], enabled: true, at: { x: index, y }, extra: mark };
  }

  refresh(): void {
    const { found, given } = this.world();
    const state = JSON.stringify([found, given, this.page]);
    if (state === this.shown) return;
    this.shown = state;
    const { ids } = PAGES[this.page]!;
    const last = Math.ceil(ids.length / COLUMNS);
    this.grid.setItems([...ids.map((id, i) => this.item(id, i)), ...PAGES.map((page, i) => this.tab(page, i, last)), backItem(this.backButton(), { x: COLUMNS - 1, y: last })]);
    this.grid.button(`page${this.page}`)!.classList.add('on');
    for (const id of ids) this.grid.button(id)!.classList.toggle('on', given.includes(id));
    const next = MUSEUM_PRESENTS.find((present) => present.count > given.length);
    this.detail.replaceChildren(
      ...(next ? [picture(icon('present')), el('span', 'number', `${given.length}/${next.count}`), el('span', 'label', TEXT.untilPresent)] : [picture(icon('goldenFish')), el('span', 'number good', `${given.length}`)]),
    );
  }

  private choose(id: string): void {
    if (id === 'back') this.leaving = true;
    else if (id.startsWith('page')) this.page = Number(id.slice(4));
    else if (this.canGive(id as FindId)) this.send({ type: 'donate', slot: this.slot, id: id as FindId });
    else animate(this.grid.button(id)!, 'wobble');
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (this.leaving || input.pressed.has('hop')) return 'close';
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('next')) this.page = (this.page + 1) % PAGES.length;
    if (input.pressed.has('prev')) this.page = (this.page + PAGES.length - 1) % PAGES.length;
    if (input.pressed.has('do')) this.choose(this.grid.current!.id);
    if (!this.leaving) this.refresh();
    return this.leaving ? 'close' : 'stay';
  }
}
