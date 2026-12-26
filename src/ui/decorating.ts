import { COSY_PRESENTS, DECO_COLORS, DECO_KINDS, DECORATIONS, GARDEN_SHOP, HOME_SHOP } from '../data/decorations';
import { TEXT } from '../data/en';
import { STYLES, stylePicture } from '../data/house';
import { decoById } from '../sim/decorations';
import { isIndoors, roomStyle } from '../sim/house';
import { playerAt } from '../sim/players';
import { packAt } from '../sim/packs';
import type { Command } from '../sim/step';
import type { DecoKind, Pack, Slot, World } from '../sim/types';
import { animate, el, picture, setText } from './dom';
import { emblemMark } from './emblem';
import { icon } from './icons';
import { backItem, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

type Send = (command: Command) => void;

/** What the three decorating menus share: a grid, a way out, and only drawing again when something changed. */
export abstract class DecoScreen implements Screen {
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

  /** What this player has with them. */
  protected get pack(): Pack {
    return packAt(this.world(), this.slot);
  }

  /** Whether there was an earlier page to go to. */
  protected stepBack(): boolean {
    return false;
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

  /** Back goes out, or first to an earlier page. */
  protected goBack(): void {
    this.leaving = true;
  }

  private pick(id: string): void {
    if (id === 'back') this.goBack();
    else this.choose(id);
    if (!this.leaving) this.refresh();
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (this.leaving || this.gone() || (input.pressed.has('hop') && !this.stepBack())) return 'close';
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('do')) this.pick(this.grid.current!.id);
    return this.leaving ? 'close' : 'stay';
  }
}

const stock = (count: number) => el('span', 'stock', String(count));

const possible = ({ coins, decoBox }: Pack, kind: DecoKind, givingBack: boolean): boolean => (givingBack ? decoBox[kind] > 0 : coins >= DECORATIONS[kind].price);
export const priceTag = (price: number) => el('span', 'price', picture(icon('coin')), String(price));
const forSale = (pack: Pack, kind: DecoKind, givingBack: boolean): MenuItem => ({
  id: kind,
  icon: kind,
  label: TEXT[kind],
  enabled: possible(pack, kind, givingBack),
  extra: el('div', 'facts', priceTag(DECORATIONS[kind].price), pack.decoBox[kind] ? stock(pack.decoBox[kind]) : null),
});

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
    const { coins, decoBox } = this.pack;
    return [coins, decoBox, this.givingBack];
  }

  protected show(): void {
    setText(this.coins, String(this.pack.coins));
    this.el.classList.toggle('giving-back', this.givingBack);
    this.grid.setItems([
      ...GARDEN_SHOP.map((kind) => forSale(this.pack, kind, this.givingBack)),
      { id: 'giveBack', icon: 'giveBack', label: TEXT.giveBack, enabled: true },
      backItem(this.backButton()),
    ]);
    this.grid.button('giveBack')!.classList.toggle('on', this.givingBack);
  }

  protected choose(id: string): void {
    if (id === 'giveBack') this.givingBack = !this.givingBack;
    else if (possible(this.pack, id as DecoKind, this.givingBack)) this.send({ type: this.givingBack ? 'returnDeco' : 'buyDeco', slot: this.slot, kind: id as DecoKind });
    else animate(this.grid.button(id)!, 'wobble');
  }
}

type Page = 'start' | 'furniture' | 'fun' | 'wall' | 'floor';
const PAGES: Record<'furniture' | 'fun', DecoKind[]> = {
  furniture: HOME_SHOP.slice(0, HOME_SHOP.indexOf('piano')),
  fun: HOME_SHOP.slice(HOME_SHOP.indexOf('piano')),
};

/** The furniture catalogue of one room, with its wallpapers and floors. */
export class CatalogScreen extends DecoScreen {
  private page: Page;
  private givingBack = false;
  private readonly coins: HTMLElement;

  constructor(world: () => World, send: Send, slot: Slot, private readonly room: number, backButton: () => string = () => '') {
    const coins = el('span', 'number');
    super('catalog compact', 4, [picture(icon('catalog')), el('div', 'purse', picture(icon('coin')), coins)], world, send, slot, backButton);
    this.coins = coins;
    this.page = 'start';
    this.refresh();
  }

  protected state() {
    const { coins, decoBox } = this.pack;
    const { home } = this.world();
    return [coins, decoBox, home, roomStyle(this.world(), this.room), this.page, this.givingBack];
  }

  private open(page: Page): void {
    this.page = page;
    this.givingBack = false;
    this.grid.select(0);
    this.refresh();
    this.grid.select(0);
  }

  protected stepBack(): boolean {
    if (this.page === 'start') return false;
    this.open('start');
    return true;
  }

  protected goBack(): void {
    if (!this.stepBack()) this.leaving = true;
  }

  protected show(): void {
    const world = this.world();
    setText(this.coins, String(this.pack.coins));
    const back = backItem(this.backButton());
    const { page } = this;
    if (page === 'start')
      return this.grid.setItems([
        { id: 'furniture', icon: 'sofa', label: TEXT.furniture, enabled: true },
        { id: 'fun', icon: 'teddy', label: TEXT.funThings, enabled: true },
        { id: 'wall', icon: 'wallpaper', label: TEXT.wallpaper, enabled: true },
        { id: 'floor', icon: 'flooring', label: TEXT.flooring, enabled: true },
        back,
      ]);
    if (page === 'furniture' || page === 'fun') {
      this.grid.setItems([...PAGES[page].map((kind) => forSale(this.pack, kind, this.givingBack)), { id: 'giveBack', icon: 'giveBack', label: TEXT.giveBack, enabled: true }, back]);
      this.grid.button('giveBack')!.classList.toggle('on', this.givingBack);
      return;
    }
    const owned = page === 'wall' ? world.home.walls : world.home.floors;
    this.grid.setItems([
      ...STYLES[page].map((style, i): MenuItem => ({
        id: `${page}${i}`,
        icon: picture(stylePicture(style, 2), 'icon swatch'),
        label: `${TEXT[page === 'wall' ? 'wallpaper' : 'flooring']} ${i + 1}`,
        enabled: owned.includes(i) || this.pack.coins >= style.price,
        extra: el('div', 'facts', owned.includes(i) ? picture(icon('tick'), 'icon gives') : priceTag(style.price)),
      })),
      back,
    ]);
    this.grid.button(`${page}${roomStyle(world, this.room)[page]}`)?.classList.add('on');
  }

  protected choose(id: string): void {
    const { page, slot } = this;
    if (page === 'start') return this.open(id as Page);
    if (id === 'giveBack') this.givingBack = !this.givingBack;
    else if (this.grid.current && !this.grid.current.enabled) animate(this.grid.button(id)!, 'wobble');
    else if (page === 'wall' || page === 'floor') this.send({ type: 'restyle', slot, room: this.room, part: page, style: Number(id.slice(page.length)) });
    else this.send({ type: this.givingBack ? 'returnDeco' : 'buyDeco', slot, kind: id as DecoKind });
  }
}

/** With more kinds than this, the box has pages. */
const ONE_PAGE = 14;
const BOX_PAGES = ['garden', 'special', 'home'] as const;
type BoxPage = (typeof BOX_PAGES)[number];
/** Special pieces are presents, or come from the workshop. */
const pageOf = (kind: DecoKind): BoxPage => (DECORATIONS[kind].home ? 'home' : DECORATIONS[kind].price > 0 ? 'garden' : 'special');
const PAGE_BUTTONS = { garden: { icon: 'smallTree', label: TEXT.forGarden }, special: { icon: 'present', label: TEXT.specialPieces }, home: { icon: 'home', label: TEXT.forHome } } as const;

/** What the children have: choose a piece to put down. */
export class DecoBoxScreen extends DecoScreen {
  private readonly cosy: HTMLElement;
  private page: BoxPage;
  private next: BoxPage = 'garden';

  constructor(world: () => World, send: Send, slot: Slot, backButton: () => string = () => '') {
    const cosy = el('div', 'cosy');
    super('deco-box', 4, [picture(icon('decoBox')), cosy], world, send, slot, backButton);
    this.cosy = cosy;
    this.page = isIndoors(playerAt(world(), slot)?.x ?? 0) ? 'home' : 'garden';
    this.refresh();
  }

  protected state() {
    const { decoBox } = this.pack;
    const { cosy } = this.world();
    return [decoBox, cosy.length, this.page];
  }

  protected show(): void {
    const { decoBox } = this.pack;
    const { cosy } = this.world();
    const next = COSY_PRESENTS.find((present) => present.hearts > cosy.length);
    this.cosy.replaceChildren(picture(icon('heart')), el('span', 'number', next ? `${cosy.length}/${next.hearts}` : String(cosy.length)), ...(next ? [picture(icon('present'))] : []));
    const all = DECO_KINDS.filter((kind) => decoBox[kind] > 0);
    const paged = all.length > ONE_PAGE;
    const pages = BOX_PAGES.filter((page) => page === this.page || all.some((kind) => pageOf(kind) === page));
    this.next = pages[(pages.indexOf(this.page) + 1) % pages.length]!;
    const owned = paged ? all.filter((kind) => pageOf(kind) === this.page) : all;
    this.el.classList.toggle('compact', paged);
    this.grid.columns = paged ? 6 : 4;
    this.grid.setItems([
      ...owned.map((kind): MenuItem => ({ id: kind, icon: kind, label: TEXT[kind], enabled: true, extra: el('div', 'facts', stock(decoBox[kind])) })),
      ...(paged && this.next !== this.page ? [{ id: 'page', ...PAGE_BUTTONS[this.next], enabled: true }] : []),
      backItem(this.backButton()),
    ]);
    if (all.length === 0) this.grid.el.prepend(el('div', 'empty', picture(icon('decoCart')), el('span', 'label', TEXT.emptyBox)));
  }

  protected choose(id: string): void {
    if (id === 'page') {
      this.page = this.next;
      return;
    }
    this.send({ type: 'chooseDeco', slot: this.slot, kind: id as DecoKind });
    this.leaving = true;
  }
}

export const COLOR_NAMES = ['red', 'yellow', 'green', 'blue', 'purple', 'pink'] as const;
export const paintPot = (color: string) => picture(`<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="#fff"/><circle cx="24" cy="24" r="19" fill="${color}"/></svg>`);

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
    const { color, by } = decoById(this.world(), this.id)!;
    const owner = this.world().avatars.find((avatar) => avatar.id === by);
    this.grid.setItems([
      { id: 'take', icon: 'decoBox', label: TEXT.take, enabled: true, extra: owner && emblemMark(owner, 'emblem owner') },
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
