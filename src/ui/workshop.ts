import { TEXT } from '../data/en';
import { CRAFT_IDS, CRAFTS } from '../data/workshop';
import { inBasket } from '../sim/bakery';
import { packAt } from '../sim/packs';
import type { Command } from '../sim/step';
import type { CraftId, Pack, Slot, World } from '../sim/types';
import { canCraft, gemsOf, hasHelper } from '../sim/workshop';
import { animate, el, picture, setText } from './dom';
import { icon } from './icons';
import { backItem, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

/** The smith turns wood, stone and gems into helpers and pretty things. */
export class WorkshopScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 4);
  private readonly stock = { wood: el('span', 'number'), stone: el('span', 'number'), gems: el('span', 'number'), coin: el('span', 'number') };
  private shown = '';
  private leaving = false;

  constructor(
    private readonly world: () => World,
    private readonly send: (command: Command) => void,
    private readonly slot: Slot,
    private readonly backButton: () => string = () => '',
  ) {
    const parts = (['wood', 'stone', 'gems', 'coin'] as const).map((id) => el('div', 'purse', picture(icon(id)), this.stock[id]));
    this.el = el('div', 'panel workshop', el('div', 'heading', ...parts), this.grid.el);
    this.grid.onClick = (id) => this.choose(id);
    this.refresh();
  }

  /** What this player has with them. */
  private get pack(): Pack {
    return packAt(this.world(), this.slot);
  }

  refresh(): void {
    const world = this.world();
    const have = { wood: inBasket(this.pack, 'wood'), stone: inBasket(this.pack, 'stone'), gems: gemsOf(this.pack), coin: this.pack.coins };
    const state = JSON.stringify([have, CRAFT_IDS.map((id) => hasHelper(world, id))]);
    if (state === this.shown) return;
    this.shown = state;
    for (const id of ['wood', 'stone', 'gems', 'coin'] as const) setText(this.stock[id], String(have[id]));
    this.grid.setItems([
      ...CRAFT_IDS.map((id): MenuItem => {
        const { wood, stone, gems, coins } = CRAFTS[id];
        const needs = Object.entries({ wood, stone, gems, coin: coins }) as [keyof typeof have, number][];
        const chips = needs.filter(([, count]) => count > 0).map(([part, count]) => el('span', have[part] >= count ? 'need' : 'need missing', picture(icon(part)), String(count)));
        return { id, icon: id, label: TEXT[id], enabled: canCraft(world, this.pack, id), extra: el('div', 'needs', ...(hasHelper(world, id) ? [el('span', 'need', picture(icon('tick')))] : chips)) };
      }),
      backItem(this.backButton()),
    ]);
    for (const id of CRAFT_IDS) this.grid.button(id)!.classList.toggle('on', hasHelper(world, id));
  }

  private choose(id: string): void {
    if (id === 'back') this.leaving = true;
    else if (canCraft(this.world(), this.pack, id as CraftId)) {
      this.send({ type: 'craft', slot: this.slot, id: id as CraftId });
      // It is in the player's hand now, ready to be placed.
      this.leaving = true;
    } else animate(this.grid.button(id)!, 'wobble');
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (this.leaving || input.pressed.has('hop')) return 'close';
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('do')) this.choose(this.grid.current!.id);
    if (!this.leaving) this.refresh();
    return this.leaving ? 'close' : 'stay';
  }
}
