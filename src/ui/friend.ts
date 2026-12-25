import { VILLAGER_LOOKS } from '../data/avatars';
import { TEXT } from '../data/en';
import { isFavourite, MAX_HEARTS } from '../data/friends';
import type { Portraits } from '../render/portraits';
import { inBasket } from '../sim/bakery';
import { PRODUCT_IDS } from '../sim/economy';
import { heartsOf } from '../sim/friends';
import { packAt } from '../sim/packs';
import type { Command } from '../sim/step';
import type { FriendId, Pack, ProductId, Slot, World } from '../sim/types';
import { hintFor } from '../sim/villagers';
import { animate, el, picture } from './dom';
import { HINTS } from './hud';
import { icon } from './icons';
import { backItem, makeRoom, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

/** One villager: how good a friend, what they wish for, and what they might like as a gift. */
export class FriendCard implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 4);
  private readonly canvas = el('canvas', 'portrait');
  private readonly hearts = el('span', 'hearts');
  private readonly detail = el('div', 'detail');
  /** What was offered stays in its place, so the selection never slides on to something else. */
  private readonly offered = new Set<ProductId>();
  private readonly wish: World['friends'][FriendId]['wish'];
  private shown = '';
  private time = 0;
  private leaving = false;

  constructor(
    private readonly world: () => World,
    private readonly send: (command: Command) => void,
    private readonly slot: Slot,
    private readonly id: FriendId,
    private readonly portraits: Portraits,
    private readonly backButton: () => string = () => '',
  ) {
    this.canvas.width = 124;
    this.canvas.height = 156;
    this.wish = world().friends[id].wish;
    this.el = el('div', 'panel friend', el('div', 'heading', this.canvas, this.hearts), this.grid.el, this.detail);
    this.grid.onClick = (item) => this.choose(item);
    const { icon: name, text } = HINTS[hintFor(world(), this.pack)];
    this.detail.append(picture(icon(name)), el('span', 'label', TEXT[text]));
    this.refresh();
  }

  /** Whether the wish on this card is still the one that counts: a new day may bring another. */
  private stillWished(): boolean {
    const { wish } = this.world().friends[this.id];
    return !!wish && wish.item === this.wish?.item && wish.count === this.wish.count;
  }

  private canGrant(): boolean {
    const { wish } = this;
    return !!wish && this.stillWished() && inBasket(this.pack, wish.item) >= wish.count;
  }

  private canGive(item: ProductId): boolean {
    return !this.world().friends[this.id].gifted && inBasket(this.pack, item) > 0;
  }

  /** What this player has with them. */
  private get pack(): Pack {
    return packAt(this.world(), this.slot);
  }

  refresh(seconds = 0): void {
    this.time += seconds;
    this.portraits.draw(VILLAGER_LOOKS[this.id]!, this.canvas, { turn: Math.sin(this.time) * 0.3, pose: this.time < 1.2 ? 'wave' : 'idle', time: this.time });
    const world = this.world();
    const friend = world.friends[this.id];
    const state = JSON.stringify([friend, this.pack.basket]);
    if (state === this.shown) return;
    this.shown = state;
    const hearts = heartsOf(world, this.id);
    this.hearts.replaceChildren(...Array.from({ length: MAX_HEARTS }, (_, i) => picture(icon('heart'), i < hearts ? 'icon' : 'icon dark')));
    if (!friend.gifted) for (const item of PRODUCT_IDS) if (item !== 'wood' && item !== 'stone' && inBasket(this.pack, item) > 0) this.offered.add(item);
    const items: MenuItem[] = PRODUCT_IDS.filter((item) => this.offered.has(item)).map((item) => ({
      id: item,
      icon: item,
      label: TEXT[item],
      enabled: this.canGive(item),
      extra: el('div', 'facts', el('span', 'stock', String(inBasket(this.pack, item))), this.pack.basket[item].golden ? el('span', 'stock gold', String(this.pack.basket[item].golden)) : null, isFavourite(this.id, item) ? picture(icon('heart'), 'icon gives') : null),
    }));
    if (this.wish) {
      const { item, count } = this.wish;
      const done = !this.stillWished();
      const have = Math.min(count, inBasket(this.pack, item));
      const facts = done ? picture(icon('tick'), 'icon gives') : el('span', have >= count ? 'number good' : 'number', `${have}/${count}`);
      items.unshift({ id: 'wish', icon: item, label: TEXT.wish, enabled: this.canGrant(), extra: el('div', 'facts', facts, picture(icon('present'), 'icon gives')) });
    }
    items.push(backItem(this.backButton()));
    makeRoom(this.el, this.grid, items.length, 12);
    this.grid.setItems(items);
    this.grid.button('wish')?.classList.add('wish');
  }

  private choose(id: string): void {
    const { slot, id: villager } = this;
    if (id !== 'back') {
      if (id === 'wish' ? !this.canGrant() : !this.canGive(id as ProductId)) return animate(this.grid.button(id)!, 'wobble');
      this.send(id === 'wish' ? { type: 'grantWish', slot, villager } : { type: 'giveGift', slot, villager, item: id as ProductId });
    }
    this.leaving = true;
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (this.leaving || input.pressed.has('hop')) return 'close';
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('do')) this.choose(this.grid.current!.id);
    return this.leaving ? 'close' : 'stay';
  }
}
