import { BASIC_FLOWERS } from '../data/flowers';
import { TEXT } from '../data/en';
import { countIn, friendNear, type Holder, packAt, type StockKey, stockList } from '../sim/packs';
import { playerAt } from '../sim/players';
import type { Command } from '../sim/step';
import type { Pack, Slot, World } from '../sim/types';
import { animate, el, picture } from './dom';
import { emblemMark } from './emblem';
import { icon, type IconName, potted } from './icons';
import { backItem, HoldRepeat, makeRoom, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

const COINS_AT_ONCE = 10;
const LOOSE: Partial<Record<StockKey, IconName>> = { coins: 'coin', sprinklers: 'sprinkler', bigSprinklers: 'bigSprinkler', fencePieces: 'fence' };
const isSeed = (key: StockKey): boolean => key.startsWith('seeds.') || key.startsWith('flowerSeeds.');

/** The picture of something from a pack. */
export const stockIcon = (key: StockKey): IconName => LOOSE[key] ?? (key.slice(key.indexOf('.') + 1) as IconName);

function stockPicture(key: StockKey): HTMLElement {
  const name = stockIcon(key);
  const pot = key.startsWith('flowerSeeds.') && BASIC_FLOWERS.find((kind) => kind === name);
  return picture(pot ? potted(pot as 'redFlower') : icon(name));
}

/** Moving things from one pack to another: the chest by the door, or a present for the other child. */
abstract class ExchangeScreen implements Screen {
  readonly el: HTMLElement;
  protected readonly grid = new MenuGrid([], 4);
  protected leaving = false;
  /** What was there stays in its place when it runs out, so the selection never slides on to something else. */
  private readonly offered = new Set<StockKey>();
  private readonly hold = new HoldRepeat();
  private shown = '';

  constructor(
    className: string,
    protected readonly heading: HTMLElement,
    protected readonly world: () => World,
    protected readonly send: (command: Command) => void,
    protected readonly slot: Slot,
    private readonly backButton: () => string,
  ) {
    this.el = el('div', `panel exchange ${className}`, heading, this.grid.el);
    this.grid.onClick = (id) => this.choose(id);
  }

  protected abstract from(): Holder;
  protected abstract to(): Holder;
  /** Buttons before the things themselves. */
  protected extras(): MenuItem[] {
    return [];
  }
  protected pressExtra(_id: string): void {}
  protected gone(): boolean {
    return false;
  }

  protected source(): Pack {
    return this.from() === 'chest' ? this.world().chest : packAt(this.world(), this.slot);
  }

  /** Another side of the menu shows other things. */
  protected turn(): void {
    this.offered.clear();
    this.shown = '';
  }

  refresh(): void {
    if (this.gone()) return;
    const source = this.source();
    const extras = this.extras();
    const state = JSON.stringify([source, extras.map((item) => [item.id, item.enabled])]);
    if (state === this.shown) return;
    this.shown = state;
    for (const { key } of stockList(source)) this.offered.add(key);
    const items = [...this.offered].map((key): MenuItem => {
      const count = countIn(source, key);
      const golden = key.startsWith('basket.') ? source.basket[stockIcon(key) as keyof Pack['basket']].golden : 0;
      const facts = el('div', 'facts', isSeed(key) ? picture(icon('sprout'), 'icon gives') : null, el('span', 'stock', String(count)), golden > 0 ? el('span', 'stock gold', String(golden)) : null);
      return { id: key, icon: stockPicture(key), label: key === 'coins' ? TEXT.coins : TEXT[stockIcon(key) as 'carrot'], enabled: count > 0, extra: facts };
    });
    makeRoom(this.el, this.grid, items.length + extras.length + 1, 12);
    this.grid.setItems([...extras, ...items, backItem(this.backButton())]);
    if (items.length === 0) this.grid.el.append(el('div', 'empty', picture(icon('basket')), el('span', 'label', TEXT.nothingHere)));
  }

  private isStock(id: string): id is StockKey {
    return this.offered.has(id as StockKey);
  }

  private choose(id: string): void {
    if (id === 'back') this.leaving = true;
    else if (!this.isStock(id)) this.pressExtra(id);
    else if (countIn(this.source(), id) === 0) animate(this.grid.button(id)!, 'wobble');
    else this.send({ type: 'transfer', slot: this.slot, from: this.from(), to: this.to(), key: id, amount: id === 'coins' ? COINS_AT_ONCE : 1 });
    if (!this.leaving) this.refresh();
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (this.leaving || this.gone() || input.pressed.has('hop')) return 'close';
    this.grid.move(input.dx, input.dz);
    const { id } = this.grid.current!;
    if (this.hold.fires(input, this.isStock(id) && countIn(this.source(), id) > 0)) this.choose(id);
    return this.leaving ? 'close' : 'stay';
  }
}

/** The chest beside the front door: put in what the other may have, or take something out. */
export class ChestScreen extends ExchangeScreen {
  private taking: boolean;

  constructor(world: () => World, send: (command: Command) => void, slot: Slot, backButton: () => string = () => '') {
    super('chest', el('div', 'heading'), world, send, slot, backButton);
    this.taking = stockList(world().chest).length > 0;
    this.refresh();
  }

  protected from(): Holder {
    return this.taking ? 'chest' : 'me';
  }

  protected to(): Holder {
    return this.taking ? 'me' : 'chest';
  }

  override refresh(): void {
    super.refresh();
    const me = this.world().avatars.find((avatar) => avatar.id === playerAt(this.world(), this.slot)?.avatarId);
    const mine = me ? emblemMark(me) : picture(icon('basket'));
    const chest = picture(icon('chest'));
    const arrow = picture(icon('play'), 'icon small');
    const row = this.taking ? [chest, arrow, mine] : [mine, arrow, chest];
    if (this.heading.dataset.taking === String(this.taking)) return;
    this.heading.dataset.taking = String(this.taking);
    this.heading.replaceChildren(...row, el('span', 'label', this.taking ? TEXT.takeOut : TEXT.putIn));
  }

  protected override extras(): MenuItem[] {
    const full = stockList(this.world().chest).length > 0;
    const other: MenuItem = this.taking
      ? { id: 'turn', icon: 'load', label: TEXT.putIn, enabled: true }
      : { id: 'turn', icon: 'save', label: TEXT.takeOut, enabled: true };
    if (!this.taking) return [other];
    return [
      other,
      { id: 'all', icon: 'basket', label: TEXT.takeAll, enabled: full },
      ...(this.world().players.length > 1 ? [{ id: 'share', icon: 'share' as const, label: TEXT.shareFairly, enabled: full }] : []),
    ];
  }

  protected override pressExtra(id: string): void {
    if (id === 'turn') {
      this.taking = !this.taking;
      this.turn();
    } else if (!this.grid.current?.enabled) animate(this.grid.button(id)!, 'wobble');
    else this.send({ type: 'emptyChest', slot: this.slot, fairly: id === 'share' });
  }
}

/** Giving something to the other child, who stands close by. */
export class GiveScreen extends ExchangeScreen {
  constructor(world: () => World, send: (command: Command) => void, slot: Slot, backButton: () => string = () => '') {
    const player = playerAt(world(), slot);
    const friend = player && friendNear(world(), player);
    const mark = world().avatars.find((avatar) => avatar.id === friend?.avatarId);
    super('give', el('div', 'heading', picture(icon('present')), picture(icon('play'), 'icon small'), mark ? emblemMark(mark) : null, el('span', 'label', TEXT.give)), world, send, slot, backButton);
    this.refresh();
  }

  protected from(): Holder {
    return 'me';
  }

  protected to(): Holder {
    return 'friend';
  }

  /** Whoever walks away does not want anything now. */
  protected override gone(): boolean {
    const player = playerAt(this.world(), this.slot);
    return !player || !friendNear(this.world(), player);
  }
}
