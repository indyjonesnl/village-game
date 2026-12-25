import { ANIMALS, MAX_ANIMALS, STORE_KINDS } from '../data/animals';
import { TEXT } from '../data/en';
import { canBuyFence, priceOf } from '../sim/economy';
import { packAt } from '../sim/packs';
import type { Command } from '../sim/step';
import type { AnimalKind, Pack, Slot, World } from '../sim/types';
import { animate, el, picture, setText } from './dom';
import { icon } from './icons';
import { backItem, HoldRepeat, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

const isAnimal = (id: string): id is AnimalKind => (STORE_KINDS as string[]).includes(id);

/** Animals and fences. */
export class AnimalStoreScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 3);
  private readonly coins = el('span', 'number');
  private readonly hold = new HoldRepeat();
  private shown = '';
  private leaving = false;

  constructor(
    private readonly world: () => World,
    private readonly send: (command: Command) => void,
    private readonly slot: Slot,
    private readonly backButton: () => string = () => '',
  ) {
    const purse = el('div', 'purse', picture(icon('coin')), this.coins);
    this.el = el('div', 'panel animal-store', el('div', 'heading', picture(icon('animalStore')), purse), this.grid.el);
    this.grid.onClick = (id) => this.choose(id);
    this.refresh();
  }

  /** What this player has with them. */
  private get pack(): Pack {
    return packAt(this.world(), this.slot);
  }

  refresh(): void {
    const { animals } = this.world();
    const { coins, fencePieces } = this.pack;
    const state = [coins, animals.length, fencePieces].join();
    if (state === this.shown) return;
    this.shown = state;
    setText(this.coins, String(coins));
    const price = (amount: number) => el('span', 'price', picture(icon('coin')), String(amount));
    const items = STORE_KINDS.map((kind): MenuItem => {
      const gives = picture(icon(ANIMALS[kind].good?.ids[0] ?? 'heart'), 'icon gives');
      return { id: kind, icon: kind, label: TEXT[kind], enabled: this.possible(kind), extra: el('div', 'facts', price(ANIMALS[kind].price), gives) };
    });
    this.grid.setItems([
      ...items,
      { id: 'fence', icon: 'fence', label: TEXT.fence, enabled: this.possible('fence'), extra: el('div', 'facts', price(priceOf('fence')), el('span', 'stock', String(fencePieces))) },
      { id: 'giveBack', icon: 'giveBack', label: TEXT.giveBack, enabled: this.possible('giveBack'), extra: el('div', 'facts', picture(icon('fence'), 'icon gives')) },
      backItem(this.backButton()),
    ]);
  }

  private possible(id: string): boolean {
    const world = this.world();
    if (isAnimal(id)) return world.animals.length < MAX_ANIMALS && this.pack.coins >= ANIMALS[id].price;
    return id === 'fence' ? canBuyFence(world, this.pack) : this.pack.fencePieces > 0;
  }

  private choose(id: string): void {
    if (id === 'back') this.leaving = true;
    else if (!this.possible(id)) animate(this.grid.button(id)!, 'wobble');
    else if (isAnimal(id)) {
      this.send({ type: 'buyAnimal', slot: this.slot, kind: id });
      this.leaving = true;
    } else this.send({ type: id === 'fence' ? 'buy' : 'sellBack', slot: this.slot, item: 'fence' });
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (input.pressed.has('hop')) return 'close';
    this.grid.move(input.dx, input.dz);
    const id = this.grid.current!.id;
    if (this.hold.fires(input, (id === 'fence' || id === 'giveBack') && this.possible(id))) this.choose(id);
    return this.leaving ? 'close' : 'stay';
  }
}
