import { CROPS } from '../data/crops';
import { TEXT } from '../data/en';
import { priceNow, refundOf, type ShopItem, shopItems, stockOf } from '../sim/economy';
import { packAt } from '../sim/packs';
import type { Command } from '../sim/step';
import { inSeason, seasonOf } from '../sim/seasons';
import type { CropId, Pack, Slot, World } from '../sim/types';
import { animate, el, picture, setText } from './dom';
import { icon } from './icons';
import { backItem, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

/** Seeds and sprinklers: buy with Do, or switch to giving back. */
export class ShopScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 4);
  private readonly coins = el('span', 'number');
  private givingBack = false;
  private shown = '';
  private leaving = false;

  constructor(
    private readonly world: () => World,
    private readonly send: (command: Command) => void,
    private readonly slot: Slot,
    private readonly backButton: () => string = () => '',
  ) {
    const purse = el('div', 'purse', picture(icon('coin')), this.coins);
    this.el = el('div', 'panel shop', el('div', 'heading', picture(icon('shop')), purse), this.grid.el);
    this.grid.onClick = (id) => this.choose(id);
    this.refresh();
  }

  /** What this player has with them. */
  private get pack(): Pack {
    return packAt(this.world(), this.slot);
  }

  refresh(): void {
    const world = this.world();
    const items = shopItems(world);
    const state = JSON.stringify([items.map((item) => stockOf(this.pack, item)), items.map((item) => this.price(item)), this.pack.coins, this.givingBack, seasonOf(world)]);
    if (state === this.shown) return;
    this.shown = state;
    setText(this.coins, String(this.pack.coins));
    this.el.classList.toggle('giving-back', this.givingBack);
    if (items.length === 0) {
      this.grid.setItems([backItem(this.backButton())]);
      this.grid.el.prepend(el('div', 'empty', picture(icon('ideas')), el('span', 'label', TEXT.hintIdeas)));
      return;
    }
    const buttons: MenuItem[] = items.map((item) => ({
      id: item,
      icon: item,
      label: TEXT[item],
      enabled: this.possible(item),
      extra: el('div', 'facts', el('span', 'price', picture(icon('coin')), String(this.price(item))), world.bargain.item === item && !this.givingBack ? picture(icon('star'), 'icon bargain') : null, el('span', 'stock', String(stockOf(this.pack, item))), item in CROPS && inSeason(world, item as CropId) ? picture(icon(seasonOf(world)), 'icon in-season') : null),
    }));
    this.grid.setItems([...buttons, { id: 'giveBack', icon: 'giveBack', label: TEXT.giveBack, enabled: true }, backItem(this.backButton())]);
    this.grid.button('giveBack')!.classList.toggle('on', this.givingBack);
  }

  private possible(item: ShopItem): boolean {
    const world = this.world();
    return this.givingBack ? stockOf(this.pack, item) > 0 : this.pack.coins >= priceNow(world, item);
  }

  private price(item: ShopItem): number {
    return this.givingBack ? refundOf(this.pack, item) : priceNow(this.world(), item);
  }

  private choose(id: string): void {
    if (id === 'back') {
      this.leaving = true;
      return;
    }
    if (id === 'giveBack') {
      this.givingBack = !this.givingBack;
      this.refresh();
      return;
    }
    const item = id as ShopItem;
    if (this.possible(item)) this.send({ type: this.givingBack ? 'sellBack' : 'buy', slot: this.slot, item });
    else animate(this.grid.button(id)!, 'wobble');
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (input.pressed.has('hop')) return 'close';
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('do') && this.grid.current) this.choose(this.grid.current.id);
    return this.leaving ? 'close' : 'stay';
  }
}
