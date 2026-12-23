import { COSY_PRESENTS, DECO_COLORS, DECO_KINDS, DECORATIONS, SHOP_DECOS } from '../data/decorations';
import { TEXT } from '../data/en';
import { decoById } from '../sim/decorations';
import type { Command } from '../sim/step';
import type { DecoKind, Slot, World } from '../sim/types';
import { animate, el, picture, setText } from './dom';
import { icon } from './icons';
import { backItem, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

type Send = (command: Command) => void;

/** What the three decorating menus share: a grid, a way out, and only drawing again when something changed. */
abstract class DecoScreen implements Screen {
  readonly el: HTMLElement;
  protected readonly grid: MenuGrid;
  protected leaving = false;
  private shown = '';

  constructor(
    className: string,
    columns: number,
    heading: (Node | null)[],
    protected readonly world: () => World,
    protected readonly send: Send,
    protected readonly slot: Slot,
    protected readonly backButton: () => string,
  ) {
    this.grid = new MenuGrid([], columns);
    this.el = el('div', `panel ${className}`, heading.length ? el('div', 'heading', ...heading) : null, this.grid.el);
    this.grid.onClick = (id) => this.pick(id);
  }

  /** Everything the menu depends on. */
  protected abstract state(): unknown;
  protected abstract show(): void;
  protected abstract choose(id: string): void;
  protected gone(): boolean {
    return false;
  }

  refresh(): void {
    if (this.gone()) return;
    const state = JSON.stringify(this.state());
    if (state === this.shown) return;
    this.shown = state;
    this.show();
  }

  private pick(id: string): void {
    if (id === 'back') this.leaving = true;
    else this.choose(id);
    if (!this.leaving) this.refresh();
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (this.leaving || this.gone() || input.pressed.has('hop')) return 'close';
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('do')) this.pick(this.grid.current!.id);
    return this.leaving ? 'close' : 'stay';
  }
}

const stock = (count: number) => el('span', 'stock', String(count));

/** The gardener's cart: everything for the garden, or giving it back. */
export class DecoCartScreen extends DecoScreen {
  private givingBack = false;
  private readonly coins: HTMLElement;

  constructor(world: () => World, send: Send, slot: Slot, backButton: () => string = () => '') {
    const coins = el('span', 'number');
    super('deco-cart compact', 5, [picture(icon('decoCart')), el('div', 'purse', picture(icon('coin')), coins)], world, send, slot, backButton);
    this.coins = coins;
    this.refresh();
  }

  protected state() {
    const { coins, decoBox } = this.world();
    return [coins, decoBox, this.givingBack];
  }

  protected show(): void {
    const { coins, decoBox } = this.world();
    setText(this.coins, String(coins));
    this.el.classList.toggle('giving-back', this.givingBack);
    this.grid.setItems([
      ...SHOP_DECOS.map((kind): MenuItem => ({
        id: kind,
        icon: kind,
        label: TEXT[kind],
        enabled: this.possible(kind),
        extra: el('div', 'facts', el('span', 'price', picture(icon('coin')), String(DECORATIONS[kind].price)), decoBox[kind] ? stock(decoBox[kind]) : null),
      })),
      { id: 'giveBack', icon: 'giveBack', label: TEXT.giveBack, enabled: true },
      backItem(this.backButton()),
    ]);
    this.grid.button('giveBack')!.classList.toggle('on', this.givingBack);
  }

  private possible(kind: DecoKind): boolean {
    const { coins, decoBox } = this.world();
    return this.givingBack ? decoBox[kind] > 0 : coins >= DECORATIONS[kind].price;
  }

  protected choose(id: string): void {
    if (id === 'giveBack') this.givingBack = !this.givingBack;
    else if (this.possible(id as DecoKind)) this.send({ type: this.givingBack ? 'returnDeco' : 'buyDeco', slot: this.slot, kind: id as DecoKind });
    else animate(this.grid.button(id)!, 'wobble');
  }
}

/** What the children have: choose a piece to put down. */
export class DecoBoxScreen extends DecoScreen {
  private readonly cosy: HTMLElement;

  constructor(world: () => World, send: Send, slot: Slot, backButton: () => string = () => '') {
    const cosy = el('div', 'cosy');
    super('deco-box', 4, [picture(icon('decoBox')), cosy], world, send, slot, backButton);
    this.cosy = cosy;
    this.refresh();
  }

  protected state() {
    const { decoBox, cosy } = this.world();
    return [decoBox, cosy.length];
  }

  protected show(): void {
    const { decoBox, cosy } = this.world();
    const next = COSY_PRESENTS.find((present) => present.hearts > cosy.length);
    this.cosy.replaceChildren(picture(icon('heart')), el('span', 'number', next ? `${cosy.length}/${next.hearts}` : String(cosy.length)), ...(next ? [picture(icon('present'))] : []));
    const owned = DECO_KINDS.filter((kind) => decoBox[kind] > 0);
    this.grid.setItems([
      ...owned.map((kind): MenuItem => ({ id: kind, icon: kind, label: TEXT[kind], enabled: true, extra: el('div', 'facts', stock(decoBox[kind])) })),
      backItem(this.backButton()),
    ]);
    if (owned.length === 0) this.grid.el.prepend(el('div', 'empty', picture(icon('decoCart')), el('span', 'label', TEXT.emptyBox)));
  }

  protected choose(id: string): void {
    this.send({ type: 'chooseDeco', slot: this.slot, kind: id as DecoKind });
    this.leaving = true;
  }
}

const COLOR_NAMES = ['red', 'yellow', 'green', 'blue', 'purple', 'pink'] as const;
const paintPot = (color: string) => picture(`<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="#fff"/><circle cx="24" cy="24" r="19" fill="${color}"/></svg>`);

/** One piece that stands in the village. Sits low on the screen, so its colours can be seen while choosing. */
export class DecoCard extends DecoScreen {
  constructor(world: () => World, send: Send, slot: Slot, private readonly id: number, backButton: () => string = () => '') {
    super('deco-card', 8, [], world, send, slot, backButton);
    this.refresh();
  }

  protected gone(): boolean {
    return !decoById(this.world(), this.id);
  }

  protected state() {
    return decoById(this.world(), this.id)?.color;
  }

  protected show(): void {
    const { color } = decoById(this.world(), this.id)!;
    this.grid.setItems([
      { id: 'take', icon: 'decoBox', label: TEXT.take, enabled: true },
      ...DECO_COLORS.map((paint, i): MenuItem => ({ id: `color${i}`, icon: paintPot(paint), label: TEXT[COLOR_NAMES[i]!], enabled: true })),
      backItem(this.backButton()),
    ]);
    this.grid.button(`color${color}`)?.classList.add('on');
  }

  protected choose(id: string): void {
    const { slot, id: deco } = this;
    if (id === 'take') {
      this.send({ type: 'takeDeco', slot, deco });
      this.leaving = true;
    } else this.send({ type: 'paintDeco', slot, deco, color: Number(id.slice(5)) });
  }
}
