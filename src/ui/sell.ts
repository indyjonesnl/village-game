import { TEXT } from '../data/en';
import { anythingToSell, basketCount, basketValue, nextValue, PRODUCT_IDS } from '../sim/economy';
import { packAt } from '../sim/packs';
import type { Command } from '../sim/step';
import type { Pack, ProductId, Slot, World } from '../sim/types';
import { animate, el, picture, setText } from './dom';
import { icon } from './icons';
import { backItem, HoldRepeat, makeRoom, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

/** The crate: sell everything, or choose what to sell and keep the rest. */
export class SellScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 4);
  private readonly coins = el('span', 'number');
  /** Crops stay in the menu when they run out, so the selection never slips to another one. */
  private readonly offered = new Set<ProductId>();
  private shown = '';
  private leaving = false;
  private readonly hold = new HoldRepeat();

  constructor(
    private readonly world: () => World,
    private readonly send: (command: Command) => void,
    private readonly slot: Slot,
    private readonly backButton: () => string = () => '',
  ) {
    const purse = el('div', 'purse', picture(icon('coin')), this.coins);
    this.el = el('div', 'panel sell', el('div', 'heading', picture(icon('basket')), purse), this.grid.el);
    this.grid.onClick = (id) => this.choose(id);
    this.refresh();
  }

  private stock(id: ProductId): number {
    const { normal, golden } = this.pack.basket[id];
    return normal + golden;
  }

  /** What this player has with them. */
  private get pack(): Pack {
    return packAt(this.world(), this.slot);
  }

  refresh(): void {
    const state = JSON.stringify([this.pack.basket, this.pack.coins]);
    if (state === this.shown) return;
    this.shown = state;
    setText(this.coins, String(this.pack.coins));
    for (const id of PRODUCT_IDS) if (this.stock(id) > 0) this.offered.add(id);
    const price = (coins: number) => el('span', 'price', picture(icon('coin')), String(coins));
    const crops = PRODUCT_IDS.filter((id) => this.offered.has(id)).map((id): MenuItem => {
      const { golden } = this.pack.basket[id];
      const facts = el('div', 'facts', price(nextValue(this.pack, id)), el('span', 'stock', String(this.stock(id))), golden > 0 ? el('span', 'stock gold', String(golden)) : null);
      return { id, icon: id, label: TEXT[id], enabled: this.stock(id) > 0, extra: facts };
    });
    const all: MenuItem = { id: 'all', icon: 'basket', label: TEXT.sellAll, enabled: basketCount(this.pack) > 0, extra: el('div', 'facts', price(basketValue(this.pack))) };
    makeRoom(this.el, this.grid, crops.length + 2, 12);
    this.grid.setItems([all, ...crops, backItem(this.backButton())]);
  }

  private choose(id: string): void {
    if (id === 'back') this.leaving = true;
    else if (id === 'all' || this.stock(id as ProductId) > 0) this.send({ type: 'sell', slot: this.slot, crop: id as ProductId | 'all' });
    else animate(this.grid.button(id)!, 'wobble');
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (input.pressed.has('hop') || !anythingToSell(this.pack)) return 'close';
    this.grid.move(input.dx, input.dz);
    const id = this.grid.current!.id;
    if (this.hold.fires(input, PRODUCT_IDS.some((product) => product === id && this.stock(product) > 0))) this.choose(id);
    return this.leaving ? 'close' : 'stay';
  }
}
