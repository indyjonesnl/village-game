import { BAKE_IDS } from '../data/bakery';
import { TEXT } from '../data/en';
import type { Command } from '../sim/step';
import type { BakeId, Slot, World } from '../sim/types';
import { DecoScreen } from './decorating';
import { animate, el } from './dom';
import { backItem, type MenuItem } from './menu';

/** What to eat at a table in the bakery. Golden ones are never offered. */
export class TreatScreen extends DecoScreen {
  private readonly offered: BakeId[];
  private eaten = false;

  constructor(world: () => World, send: (command: Command) => void, slot: Slot, backButton: () => string = () => '') {
    super('treat deco-card', 7, [], world, send, slot, backButton);
    this.offered = BAKE_IDS.filter((id) => world().basket[id].normal > 0);
    this.refresh();
  }

  protected gone(): boolean {
    return this.eaten;
  }

  protected state() {
    return BAKE_IDS.map((id) => this.world().basket[id].normal);
  }

  protected show(): void {
    const { basket } = this.world();
    this.grid.setItems([...this.offered.map((id): MenuItem => ({ id, icon: id, label: TEXT[id], enabled: basket[id].normal > 0, extra: el('span', 'cap', String(basket[id].normal)) })), backItem(this.backButton())]);
  }

  protected choose(id: string): void {
    if (!this.grid.current?.enabled) return animate(this.grid.button(id)!, 'wobble');
    this.send({ type: 'treat', slot: this.slot, id: id as BakeId });
    this.eaten = true;
  }
}
