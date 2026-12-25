import { CROP_IDS } from '../data/crops';
import { DECO_COLORS } from '../data/decorations';
import { TEXT } from '../data/en';
import { ORNAMENTS } from '../data/festivals';
import { festivalOf } from '../sim/seasons';
import type { Command } from '../sim/step';
import type { CropId, SeasonId, Slot, World } from '../sim/types';
import { COLOR_NAMES, DecoScreen, paintPot } from './decorating';
import { animate, el, picture } from './dom';
import { bauble, icon } from './icons';
import { backItem, type MenuItem } from './menu';

/** What children can do on the crossing during a festival. Sits low on the screen, so the festival stays in view. */
export class PartyScreen extends DecoScreen {
  private readonly season: SeasonId | null;
  /** Crops stay in the menu when they run out, so nothing slides under the selection. Golden ones are never offered. */
  private readonly offered = new Set<CropId>();

  constructor(world: () => World, send: (command: Command) => void, slot: Slot, backButton: () => string = () => '') {
    super('party deco-card', 7, [], world, send, slot, backButton);
    this.season = festivalOf(world());
    this.refresh();
  }

  protected gone(): boolean {
    return festivalOf(this.world()) !== this.season || this.season === null;
  }

  protected state() {
    const world = this.world();
    return [CROP_IDS.map((id) => this.pack.basket[id].normal), world.party.soup];
  }

  private crops(): MenuItem[] {
    const world = this.world();
    for (const id of CROP_IDS) if (this.pack.basket[id].normal > 0) this.offered.add(id);
    return CROP_IDS.filter((id) => this.offered.has(id)).map((id) => {
      const inside = world.party.soup.includes(id);
      return { id, icon: id, label: TEXT[id], enabled: !inside && this.pack.basket[id].normal > 0, extra: inside ? picture(icon('tick'), 'icon gives') : el('span', 'cap', String(this.pack.basket[id].normal)) };
    });
  }

  protected show(): void {
    const back = backItem(this.backButton());
    if (this.season === 'summer') this.grid.setItems([...DECO_COLORS.map((color, i): MenuItem => ({ id: `rocket${i}`, icon: paintPot(color), label: TEXT[COLOR_NAMES[i]!], enabled: true })), back]);
    else if (this.season === 'winter')
      this.grid.setItems([...ORNAMENTS.map((color, i): MenuItem => ({ id: `hang${i}`, icon: i === 5 ? 'star' : picture(bauble(color)), label: TEXT[i === 5 ? 'star' : i === 4 ? 'light' : 'bauble'], enabled: true })), back]);
    else {
      this.grid.setItems([...this.crops(), { id: 'eat', icon: 'soupBowl', label: TEXT.eatSoup, enabled: true }, back]);
      for (const id of this.world().party.soup) this.grid.button(id)?.classList.add('on');
    }
  }

  protected choose(id: string): void {
    const { slot } = this;
    if (!this.grid.current?.enabled) animate(this.grid.button(id)!, 'wobble');
    else if (id === 'eat') this.send({ type: 'eatSoup', slot });
    else if (id.startsWith('rocket')) this.send({ type: 'rocket', slot, color: Number(id.slice(6)) });
    else if (id.startsWith('hang')) this.send({ type: 'hang', slot, kind: Number(id.slice(4)) });
    else this.send({ type: 'soup', slot, crop: id as CropId });
  }
}
