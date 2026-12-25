import { BAKE_IDS, MAX_OVENS, RECIPES } from '../data/bakery';
import { TEXT } from '../data/en';
import { canBake, inBasket } from '../sim/bakery';
import { packAt } from '../sim/packs';
import type { Command } from '../sim/step';
import { HOUR } from '../sim/time';
import type { BakeId, Pack, ProductId, Slot, World } from '../sim/types';
import { animate, el, picture } from './dom';
import { icon } from './icons';
import { backItem, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

/** Hand in the ingredients; the baker does the rest. */
export class BakeryScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 4);
  private readonly ovens = el('div', 'ovens');
  private shown = '';
  private leaving = false;

  constructor(
    private readonly world: () => World,
    private readonly send: (command: Command) => void,
    private readonly slot: Slot,
    private readonly backButton: () => string = () => '',
  ) {
    this.el = el('div', 'panel bakery', el('div', 'heading', picture(icon('bakery')), this.ovens), this.grid.el);
    this.grid.onClick = (id) => this.choose(id);
    this.refresh();
  }

  /** What this player has with them. */
  private get pack(): Pack {
    return packAt(this.world(), this.slot);
  }

  refresh(): void {
    const world = this.world();
    const baked = world.oven.map(({ id, ticks }) => Math.round((1 - ticks / (RECIPES[id].hours * HOUR)) * 50) * 2);
    const state = JSON.stringify([this.pack.basket, world.oven.map((o) => [o.id, o.golden]), baked]);
    if (state === this.shown) return;
    this.shown = state;
    this.ovens.replaceChildren(
      ...Array.from({ length: MAX_OVENS }, (_, i) => {
        const item = world.oven[i];
        if (!item) return el('div', 'oven');
        const bar = el('div', 'bar', el('div', 'fill'));
        (bar.firstChild as HTMLElement).style.width = `${baked[i]}%`;
        return el('div', item.golden ? 'oven golden' : 'oven', picture(icon(item.id)), bar);
      }),
    );
    this.grid.setItems([
      ...BAKE_IDS.map((id): MenuItem => {
        const needs = Object.entries(RECIPES[id].needs) as [ProductId, number][];
        const parts = needs.map(([part, count]) => el('span', inBasket(this.pack, part) >= count ? 'need' : 'need missing', picture(icon(part)), String(count)));
        const price = el('span', 'price', picture(icon('coin')), String(RECIPES[id].sellPrice));
        return { id, icon: id, label: TEXT[id], enabled: canBake(world, this.pack, id), extra: el('div', 'recipe', el('div', 'needs', ...parts), price) };
      }),
      backItem(this.backButton()),
    ]);
  }

  private choose(id: string): void {
    if (id === 'back') this.leaving = true;
    else if (canBake(this.world(), this.pack, id as BakeId)) this.send({ type: 'bake', slot: this.slot, id: id as BakeId });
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
