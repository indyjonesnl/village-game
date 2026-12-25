import { ANIMAL_NAMES, ANIMALS } from '../data/animals';
import { CROP_IDS } from '../data/crops';
import { TEXT } from '../data/en';
import { animalById, canFeed } from '../sim/animals';
import { helps } from '../sim/friends';
import { packAt } from '../sim/packs';
import type { Command } from '../sim/step';
import type { Animal, Pack, ProductId, Slot, World } from '../sim/types';
import { animate, el, picture, setText } from './dom';
import { icon } from './icons';
import { backItem, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

/** An animal with many favourites is offered the cheapest few. */
const MOST = 3;

/** One animal: feed it, take it along, or find it another name. */
export class AnimalCard implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 4);
  private readonly name = el('span', 'number');
  private readonly hearts = el('span', 'hearts');
  private readonly offered = new Set<ProductId>();
  private shown = '';
  private sure = false;
  private leaving = false;

  constructor(
    private readonly world: () => World,
    private readonly send: (command: Command) => void,
    private readonly slot: Slot,
    private readonly id: number,
    private readonly backButton: () => string = () => '',
  ) {
    const animal = animalById(world(), id);
    this.el = el('div', 'panel animal-card', el('div', 'heading', animal ? picture(icon(animal.kind)) : null, this.name, this.hearts), this.grid.el);
    this.grid.onClick = (item) => this.choose(item);
    this.refresh();
  }

  /** What this player has with them. */
  private get pack(): Pack {
    return packAt(this.world(), this.slot);
  }

  refresh(): void {
    const world = this.world();
    const animal = animalById(world, this.id);
    if (!animal) return;
    const menu = this.menu(animal);
    for (const food of menu) if (this.edible(food)) this.offered.add(food);
    // Food that runs out stays in its place: otherwise the selection would slide on to another button.
    const food = menu.filter((crop) => this.offered.has(crop));
    const state = JSON.stringify([animal.name, animal.petted, animal.fed, this.canPaint(), food.map((crop) => this.pack.basket[crop].normal), this.sure]);
    if (state === this.shown) return;
    this.shown = state;
    setText(this.name, animal.name);
    this.hearts.replaceChildren(...Array.from({ length: Number(animal.petted) + animal.fed }, () => picture(icon('heart'))));
    const { favourites } = ANIMALS[animal.kind];
    this.grid.setItems([
      { id: 'come', icon: 'come', label: TEXT.come, enabled: true },
      ...food.map((crop): MenuItem => ({
        id: crop,
        icon: crop,
        label: TEXT[crop],
        enabled: this.edible(crop),
        extra: el('div', 'facts', el('span', 'stock', String(this.pack.basket[crop].normal)), favourites.includes(crop) ? picture(icon('heart'), 'icon gives') : null),
      })),
      { id: 'name', icon: 'dice', label: TEXT.otherName, enabled: true },
      ...(this.canPaint() ? [{ id: 'color', icon: 'rainbow' as const, label: TEXT.otherColor, enabled: true }] : []),
      { id: 'giveBack', icon: this.sure ? 'sad' : 'giveBack', label: this.sure ? TEXT.giveBackSure : TEXT.giveBack, enabled: true },
      backItem(this.backButton()),
    ]);
  }

  private canPaint(): boolean {
    return helps(this.world(), 'newcomer', 1);
  }

  private menu({ kind }: Animal): ProductId[] {
    const { basket } = this.pack;
    const extra = ANIMALS[kind].favourites.filter((id) => !(CROP_IDS as ProductId[]).includes(id));
    const stocked = extra.filter((id) => basket[id].normal > 0 && !this.offered.has(id));
    const room = Math.max(0, MOST - extra.filter((id) => this.offered.has(id)).length);
    return [...extra.filter((id) => this.offered.has(id)), ...stocked.slice(0, room), ...CROP_IDS];
  }

  private edible(crop: ProductId): boolean {
    const animal = animalById(this.world(), this.id);
    return !!animal && canFeed(this.pack, animal, crop);
  }

  private choose(id: string): void {
    const { slot, id: animal } = this;
    if (id === 'giveBack' && !this.sure) {
      this.sure = true;
      return this.refresh();
    }
    if (id === 'giveBack') this.send({ type: 'returnAnimal', slot, animal });
    else if (id === 'color') this.send({ type: 'animalColor', slot, animal });
    else if (id === 'come') this.send({ type: 'come', slot, animal });
    else if (id === 'name') {
      this.sure = false;
      const names = ANIMAL_NAMES.filter((name) => !this.world().animals.some((a) => a.name === name));
      this.send({ type: 'rename', slot, animal, name: names[Math.floor(Math.random() * names.length)]! });
      return;
    } else if (id !== 'back') {
      if (!this.edible(id as ProductId)) return animate(this.grid.button(id)!, 'wobble');
      this.send({ type: 'feed', slot, animal, crop: id as ProductId });
    }
    this.leaving = true;
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (input.pressed.has('hop')) return 'close';
    if (!this.leaving && !animalById(this.world(), this.id)) return 'close';
    if (input.dx || input.dz) this.sure = false;
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('do')) this.choose(this.grid.current!.id);
    return this.leaving ? 'close' : 'stay';
  }
}
