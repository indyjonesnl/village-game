import { BASIC_FLOWERS, BOUQUET_IDS, FLOWER_IDS, FLOWER_PRICE, FLOWERS, MIXES, RAINBOW_FROM } from '../data/flowers';
import { TEXT } from '../data/en';
import { sellPrice } from '../sim/economy';
import { bouquetFlowers } from '../sim/flowers';
import type { Command } from '../sim/step';
import type { BouquetId, FlowerId, Slot, World } from '../sim/types';
import { animate, el, picture, setText } from './dom';
import { icon, potted } from './icons';
import { backItem, HoldRepeat, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

const SEED = 'seed-';

/** Young flowers to plant, bouquets, and selling what was picked. */
export class FlowerShopScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 5);
  private readonly coins = el('span', 'number');
  private readonly detail = el('div', 'detail');
  private readonly hold = new HoldRepeat();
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
    this.el = el('div', 'panel flower-shop compact', el('div', 'heading', picture(icon('flowerShop')), this.detail, purse), this.grid.el);
    this.grid.onClick = (id) => this.choose(id);
    this.refresh();
  }

  private possible(id: string): boolean {
    const world = this.world();
    if (id === 'back' || id === 'giveBack') return true;
    if (id.startsWith(SEED)) return this.givingBack ? world.flowerSeeds[id.slice(SEED.length) as FlowerId] > 0 : world.coins >= FLOWER_PRICE;
    if (id === 'sellAll') return FLOWER_IDS.some((kind) => world.picked[kind] > 0);
    if (BOUQUET_IDS.some((bouquet) => bouquet === id)) return bouquetFlowers(world, id as BouquetId) !== null;
    return world.picked[id as FlowerId] > 0;
  }

  refresh(): void {
    const world = this.world();
    const { coins, picked, flowerSeeds, flowers } = world;
    const state = JSON.stringify([coins, picked, flowerSeeds, flowers.length, BOUQUET_IDS.map((id) => world.basket[id].normal), this.givingBack, this.grid.current?.id]);
    if (state === this.shown) return;
    setText(this.coins, String(coins));
    const price = (amount: number) => el('span', 'price', picture(icon('coin')), String(amount));
    const stock = (count: number) => (count > 0 ? el('span', 'stock', String(count)) : null);
    const known = (kind: FlowerId) => BASIC_FLOWERS.includes(kind) || picked[kind] + flowerSeeds[kind] > 0 || flowers.some((f) => f.kind === kind);
    const items: Omit<MenuItem, 'enabled'>[] = [
      ...BASIC_FLOWERS.map((kind) => ({ id: SEED + kind, icon: picture(potted(kind as 'redFlower')), label: TEXT[kind], extra: el('div', 'facts', price(FLOWER_PRICE), stock(flowerSeeds[kind])) })),
      ...BOUQUET_IDS.map((id) => ({ id, icon: id, label: TEXT[id], extra: el('div', 'facts', price(sellPrice(id)), stock(world.basket[id].normal)) })),
      ...FLOWER_IDS.map((kind) => ({ id: kind, icon: picture(icon(kind), known(kind) ? 'icon' : 'icon dark'), label: known(kind) ? TEXT[kind] : '?', extra: el('div', 'facts', price(FLOWERS[kind].sellPrice), stock(picked[kind])) })),
      { id: 'sellAll', icon: 'basket', label: TEXT.sellFlowers, extra: el('div', 'facts', price(FLOWER_IDS.reduce((sum, kind) => sum + picked[kind] * FLOWERS[kind].sellPrice, 0))) },
      { id: 'giveBack', icon: 'giveBack', label: TEXT.giveBack },
    ];
    this.grid.setItems([...items.map((item) => ({ ...item, enabled: this.possible(item.id) })), backItem(this.backButton())]);
    this.grid.button('giveBack')!.classList.toggle('on', this.givingBack);
    this.el.classList.toggle('giving-back', this.givingBack);
    this.showDetail();
    this.shown = JSON.stringify([coins, picked, flowerSeeds, flowers.length, BOUQUET_IDS.map((id) => world.basket[id].normal), this.givingBack, this.grid.current?.id]);
  }

  /** What makes the chosen colour, or which flowers go in the bouquet. */
  private showDetail(): void {
    const id = this.grid.current?.id;
    const from = MIXES.find((mix) => mix.to === id)?.from ?? (id === 'rainbowFlower' ? RAINBOW_FROM : (BOUQUET_IDS.some((b) => b === id) && bouquetFlowers(this.world(), id as BouquetId)) || []);
    this.detail.replaceChildren(...from.flatMap((kind, i) => [...(i > 0 ? [el('span', 'number', '+')] : []), picture(icon(kind))]));
  }

  private choose(id: string): void {
    const { slot } = this;
    if (id === 'back') this.leaving = true;
    else if (id === 'giveBack') this.givingBack = !this.givingBack;
    else if (!this.possible(id)) animate(this.grid.button(id)!, 'wobble');
    else if (id.startsWith(SEED)) this.send({ type: this.givingBack ? 'returnFlower' : 'buyFlower', slot, kind: id.slice(SEED.length) as FlowerId });
    else if (id === 'sellAll') this.send({ type: 'sellFlowers', slot, kind: 'all' });
    else if (BOUQUET_IDS.some((bouquet) => bouquet === id)) this.send({ type: 'tieBouquet', slot, id: id as BouquetId });
    else this.send({ type: 'sellFlowers', slot, kind: id as FlowerId });
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (this.leaving || input.pressed.has('hop')) return 'close';
    this.grid.move(input.dx, input.dz);
    const { id } = this.grid.current!;
    const repeats = !['back', 'giveBack', 'sellAll'].includes(id) && this.possible(id);
    if (this.hold.fires(input, repeats)) this.choose(id);
    if (!this.leaving) this.refresh();
    return this.leaving ? 'close' : 'stay';
  }
}
