import { TEXT } from '../data/en';
import { IDEAS } from '../data/ideas';
import { canPayIdea, ideaById, ideaStatus, leftToPay } from '../sim/ideas';
import { packAt } from '../sim/packs';
import type { Command } from '../sim/step';
import type { Deeds, IdeaId, Pack, Slot, World } from '../sim/types';
import { animate, el, picture, setText } from './dom';
import { icon, type IconName } from './icons';
import { backItem, HoldRepeat, MenuGrid, type MenuInput, type Screen } from './menu';

/** The tree grows upwards: first ideas at the bottom. */
const PLACES: Record<IdeaId, { x: number; y: number }> = {
  boat: { x: 0, y: 0 },
  crystalHall: { x: 1, y: 0 },
  watermelon: { x: 2, y: 0 },
  workshop: { x: 3, y: 0 },
  mountainPath: { x: 4, y: 0 },
  cableCar: { x: 5, y: 0 },
  school: { x: 6, y: 0 },
  museum: { x: 0, y: 1 },
  tomato: { x: 1, y: 1 },
  pumpkin: { x: 2, y: 1 },
  hugeField: { x: 3, y: 1 },
  forestPath: { x: 4, y: 1 },
  ancientHall: { x: 5, y: 1 },
  bakery: { x: 6, y: 1 },
  beachPath: { x: 0, y: 2 },
  strawberry: { x: 1, y: 2 },
  bigField: { x: 2, y: 2 },
  wideField: { x: 3, y: 2 },
  seedBag: { x: 4, y: 2 },
  sprinkler: { x: 5, y: 2 },
  flowerShop: { x: 0, y: 3 },
  leftRoom: { x: 1, y: 3 },
  sunflower: { x: 2, y: 3 },
  bigCan: { x: 4, y: 3 },
  rightRoom: { x: 5, y: 3 },
};
const BACK_PLACE = { x: 3, y: 3 };
const DEED_ICONS: Record<keyof Deeds, IconName> = { harvest: 'basket', water: 'drop', plant: 'sprout', harvestStrawberry: 'strawberry', harvestPumpkin: 'pumpkin', hearts: 'talk', cosy: 'decoBox', finds: 'scallop', insects: 'monarch', materials: 'materials' };

export class IdeaTreeScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 4);
  private readonly coins = el('span', 'number');
  private readonly detail = el('div', 'detail');
  private shown = '';
  private leaving = false;
  private readonly hold = new HoldRepeat();

  constructor(
    private readonly world: () => World,
    private readonly send: (command: Command) => void,
    private readonly slot: Slot,
    private readonly backButton: () => string = () => '',
  ) {
    const purse = el('div', 'purse', picture(icon('coin')), this.coins);
    this.el = el('div', 'panel ideas', el('div', 'heading', picture(icon('ideas')), purse), this.grid.el, this.detail);
    this.grid.onClick = (id) => this.choose(id as IdeaId | 'back');
    this.refresh();
  }

  /** What this player has with them. */
  private get pack(): Pack {
    return packAt(this.world(), this.slot);
  }

  refresh(): void {
    const world = this.world();
    const state = JSON.stringify([world.ideas, world.deeds, world.savings, this.pack.coins, this.grid.current?.id]);
    if (state === this.shown) return;
    setText(this.coins, String(this.pack.coins));
    const visible = IDEAS.filter((idea) => ideaStatus(world, idea.id) !== 'hidden');
    this.grid.setItems([
      ...visible.map((idea) => {
        const bar = el('div', 'bar', el('div', 'fill'));
        // Once enough was done, the bar shows how full the piggy bank is.
        const saving = ideaStatus(world, idea.id) === 'full' && idea.coins > 0;
        const share = saving ? 1 - leftToPay(world, idea.id) / idea.coins : world.deeds[idea.deed] / idea.count;
        bar.classList.toggle('saving', saving);
        (bar.firstChild as HTMLElement).style.width = `${Math.min(1, share) * 100}%`;
        return { id: idea.id, icon: idea.id, label: TEXT[idea.id], enabled: ideaStatus(world, idea.id) !== 'silhouette', at: PLACES[idea.id], extra: bar };
      }),
      backItem(this.backButton(), BACK_PLACE),
    ]);
    for (const idea of visible) this.grid.button(idea.id)!.dataset.status = ideaStatus(world, idea.id);
    this.showDetail();
    this.shown = JSON.stringify([world.ideas, world.deeds, world.savings, this.pack.coins, this.grid.current?.id]);
  }

  private showDetail(): void {
    const id = this.grid.current?.id as IdeaId | 'back' | undefined;
    if (!id || id === 'back') return this.detail.replaceChildren();
    const world = this.world();
    const idea = ideaById(id);
    const status = ideaStatus(world, id);
    if (status === 'owned') return this.detail.replaceChildren(picture(icon('tick')));
    if (status === 'silhouette') return this.detail.replaceChildren(picture(icon(idea.needs!)), picture(icon('play'), 'icon small'), picture(icon(id), 'icon dark'));
    const saved = idea.coins - leftToPay(world, id);
    const done = Math.min(world.deeds[idea.deed], idea.count);
    this.detail.replaceChildren(
      picture(icon(DEED_ICONS[idea.deed])),
      el('span', done >= idea.count ? 'number good' : 'number', `${done}/${idea.count}`),
      picture(icon('piggyBank')),
      el('span', this.pack.coins >= leftToPay(world, id) ? 'number good' : 'number', saved > 0 ? `${saved}/${idea.coins}` : String(idea.coins)),
      // Children save their fruit for an idea unless this says that picking is what counts.
      ...(idea.deed.startsWith('harvest') ? [el('span', 'label', TEXT.pickedSoFar)] : []),
      ...(idea.deed === 'hearts' ? [el('span', 'label', TEXT.heartsFromFriends)] : []),
      ...(idea.deed === 'cosy' ? [el('span', 'label', TEXT.heartsFromDeco)] : []),
      ...(idea.deed === 'insects' ? [el('span', 'label', TEXT.differentInsects)] : []),
      ...(idea.deed === 'materials' ? [el('span', 'label', TEXT.collected)] : []),
      ...(idea.deed === 'finds' ? [el('span', 'label', TEXT.differentFinds)] : []),
    );
  }

  private choose(id: IdeaId | 'back'): void {
    if (id === 'back') this.leaving = true;
    else if (canPayIdea(this.world(), this.pack, id)) this.send({ type: 'payIdea', slot: this.slot, id });
    else if (ideaStatus(this.world(), id) !== 'owned') animate(this.grid.button(id)!, 'wobble');
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (input.pressed.has('hop')) return 'close';
    this.grid.move(input.dx, input.dz);
    const id = this.grid.current?.id as IdeaId | 'back' | undefined;
    // Holding the button puts in more; it never goes on to another idea.
    if (id && this.hold.fires(input, id !== 'back' && canPayIdea(this.world(), this.pack, id))) this.choose(id);
    return this.leaving ? 'close' : 'stay';
  }
}
