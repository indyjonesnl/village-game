import { type FarmPart, PAINT_PARTS, type PaintPart, PAINTS, paintsFor } from '../data/farms';
import { TEXT } from '../data/en';
import { nextPrice, ownPlot } from '../sim/farms';
import { ownColor } from '../sim/packs';
import { playerAt } from '../sim/players';
import type { Command } from '../sim/step';
import type { Farm, Slot, World } from '../sim/types';
import { DecoScreen, priceTag } from './decorating';
import { animate, el, picture, setText } from './dom';
import { bauble, icon, type IconName } from './icons';
import { backItem } from './menu';

const PART_ICONS = { roof: 'roof', walls: 'walls', door: 'door', mat: 'mat', fence: 'fence', edge: 'edge' } as const satisfies Record<PaintPart, IconName>;
const GROW: Record<FarmPart, { icon: IconName; label: string }> = {
  field: { icon: 'bigField', label: TEXT.largerField },
  house: { icon: 'home', label: TEXT.largerHouse },
};

/** The board beside a farmhouse: a larger field and house, and a colour for everything. */
export class FarmScreen extends DecoScreen {
  private painting: PaintPart | null = null;
  private readonly coins: HTMLElement;

  constructor(world: () => World, send: (command: Command) => void, slot: Slot, backButton: () => string = () => '') {
    const coins = el('span', 'number');
    super('catalog farm compact', 4, [picture(icon('farm')), el('div', 'purse', picture(icon('coin')), coins)], world, send, slot, backButton);
    this.coins = coins;
    this.refresh();
  }

  private get farm(): Farm | undefined {
    const player = playerAt(this.world(), this.slot);
    return player && this.world().farms[ownPlot(this.world(), player.avatarId)];
  }

  protected gone(): boolean {
    return !this.farm;
  }

  protected state() {
    return [this.pack.coins, this.farm, this.painting];
  }

  protected stepBack(): boolean {
    const part = this.painting;
    if (!part) return false;
    this.painting = null;
    this.refresh();
    this.grid.select(2 + PAINT_PARTS.indexOf(part));
    return true;
  }

  protected goBack(): void {
    if (!this.stepBack()) this.leaving = true;
  }

  protected show(): void {
    const { farm, painting } = this;
    setText(this.coins, String(this.pack.coins));
    const back = backItem(this.backButton());
    if (!painting) {
      this.grid.setItems([
        ...(['field', 'house'] as const).map((part) => {
          const price = nextPrice(farm!, part);
          return { id: part, ...GROW[part], enabled: price !== undefined && this.pack.coins >= price, extra: el('div', 'facts', price === undefined ? picture(icon('tick'), 'icon gives') : priceTag(price)) };
        }),
        ...PAINT_PARTS.map((part) => ({ id: part, icon: PART_ICONS[part], label: TEXT[`paint_${part}`], enabled: true })),
        back,
      ]);
      return;
    }
    const own = ownColor(this.world(), farm!.owner)!;
    this.grid.setItems([
      { id: 'own', icon: picture(bauble(painting === 'walls' ? '#fff8ea' : own)), label: TEXT.usualColor, enabled: true },
      ...Array.from({ length: paintsFor(painting) }, (_, i) => ({ id: `paint${i}`, icon: PAINTS[i] ? picture(bauble(PAINTS[i])) : ('rainbow' as const), label: `${TEXT.color} ${i + 1}`, enabled: true })),
      back,
    ]);
    const chosen = farm!.paint[painting];
    this.grid.button(chosen === null ? 'own' : `paint${chosen}`)?.classList.add('on');
  }

  protected choose(id: string): void {
    const { slot, painting } = this;
    if (painting) return this.send({ type: 'paintFarm', slot, part: painting, color: id === 'own' ? null : Number(id.slice(5)) });
    if (id === 'field' || id === 'house') {
      if (this.grid.current?.enabled) this.send({ type: 'growFarm', slot, part: id });
      else animate(this.grid.button(id)!, 'wobble');
      return;
    }
    this.painting = id as PaintPart;
    this.refresh();
    this.grid.select(0);
  }
}
