import { TEXT, type TextKey } from '../data/en';
import { DECORATIONS } from '../data/decorations';
import { FLOWER_IDS } from '../data/flowers';
import { PARCELS, STAGE } from '../data/festivals';
import { BAKE_IDS } from '../data/bakery';
import { BAKE_TABLES, BARGAIN_STAND, COUNTERS, DONATION_BOX, INTERIORS, LESSON_SPOTS, MUSEUM_DESK, SCHOOL_DESK, STANDS } from '../data/interiors';
import { GAMES } from './school';
import { FARM_BOARD, FARM_EXIT, plotX } from '../data/farms';
import { DOORMAT, dwellingAt, dwellingX, ROOMS } from '../data/house';
import { BEACH_BOAT, CHESTS, ISLAND_GATE, ISLAND_PALMS, LIGHT } from '../data/island';
import { SLEDGE_STAND, SNOW_GATE } from '../data/snow';
import { TRUST, WILD } from '../data/wild';
import { CABLE_BASE, CARTS, CAVE_EXIT, CAVE_MOUTH, MOUNTAIN_GATE, ORES } from '../data/mountains';
import { FOREST_GATE, LOG_TREES } from '../data/forest';
import { BEACH_GATE } from '../data/beach';
import { PLACES, tileCenter } from '../data/layout';
import type { DeviceId } from '../input/device';
import type { SaveStatus } from '../save/session';
import { inBasket } from '../sim/bakery';
import { stockOf } from '../sim/economy';
import { farmDoor, plotAt } from '../sim/farms';
import { packAt, packOf } from '../sim/packs';
import { heldChoices, playerAt } from '../sim/players';
import { regionOf } from '../sim/regions';
import { findTarget, type Target } from '../sim/targeting';
import { DAY } from '../sim/time';
import { SEASON_DAYS } from '../data/seasons';
import { festivalOf, seasonDay, seasonOf } from '../sim/seasons';
import type { FlowerId, Pack, Player, Slot, World } from '../sim/types';
import type { Hint } from '../sim/villagers';
import { animate, el, picture, setText } from './dom';
import { emblemMark } from './emblem';
import { icon, type IconName } from './icons';

export type Locate = (slot: Slot, x: number, y: number, z: number) => { x: number; y: number } | null;

const PLACE_HEIGHT = { crate: 2.1, animalStore: 2.3, decoCart: 2.4, ideaTree: 2.2, bed: 1.4, wardrobe: 2.3, homeDoor: 2.1, chest: 1.5 };
export const HINTS: Record<Hint, { icon: IconName; text: TextKey }> = {
  ideas: { icon: 'ideas', text: 'hintIdeas' },
  harvest: { icon: 'basket', text: 'hintHarvest' },
  water: { icon: 'can', text: 'hintWater' },
  sell: { icon: 'coin', text: 'hintSell' },
  plant: { icon: 'sprout', text: 'hintPlant' },
  enjoy: { icon: 'heart', text: 'hintEnjoy' },
};
/** What the festival of each season is about. */
export const PARTY_ICONS = { spring: 'paintedEgg', summer: 'partyRocket', autumn: 'soupPot', winter: 'lightTree' } as const;
const HINT_SECONDS = 5;
const CARD_SECONDS = 5;
const CATCH_SECONDS = 2;
const WISH_DISTANCE = 7;
const MAX_CHOICES = 13;

function targetPicture(world: World, slot: Slot, target: NonNullable<Target>): { icon: IconName; x: number; y: number; z: number } {
  switch (target.kind) {
    case 'tile': {
      const { x, z } = tileCenter(world.tiles[target.index]!);
      const held = playerAt(world, slot)!.held;
      const icons = { plant: held as IconName, water: 'can', harvest: 'basket', placeSprinkler: held as IconName, pickSprinkler: 'hand' } as const;
      return { icon: icons[target.action], x, y: 1.35, z };
    }
    case 'villager': {
      const { x, z } = world.villagers.find((v) => v.id === target.id)!;
      return { icon: world.friends[target.id].hello ? 'present' : 'talk', x, y: 1.95, z };
    }
    case 'animal': {
      const { x, z, kind } = world.animals.find((a) => a.id === target.id)!;
      return { icon: { pet: 'heart', card: kind, stay: 'stay' }[target.action] as IconName, x, y: 1.5, z };
    }
    case 'deco': {
      const { gx: x, gz: z } = world.decorations.find((d) => d.id === target.id)!;
      const { kind, off } = world.decorations.find((d) => d.id === target.id)!;
      const uses = { switch: off ? 'sun' : 'moon', play: 'music', hug: 'heart', sleep: 'bed', collect: 'basket' } as const;
      const { use } = DECORATIONS[kind];
      if (target.action === 'use' || target.action === 'sleep') return { icon: kind === 'musicPlayer' ? 'music' : uses[use!], x, y: 1.9, z };
      return { icon: target.action === 'sit' ? 'sit' : 'hand', x, y: 1.6, z };
    }
    case 'placeDeco':
      return { icon: target.deco, x: target.gx, y: 1.8, z: target.gz };
    case 'decoBox': {
      const { x, z } = playerAt(world, slot)!;
      return { icon: 'decoBox', x, y: 2.1, z };
    }
    case 'flower': {
      const { gx: x, gz: z, action } = target;
      const kind = world.flowers.find((f) => f.gx === x && f.gz === z)?.kind;
      return { icon: { plant: playerAt(world, slot)!.held as FlowerId, take: 'trowel' as const, pick: kind!, water: 'can' as const }[action], x, y: 1.25, z };
    }
    case 'fence':
      return { icon: target.action === 'place' ? 'fence' : 'hand', x: target.gx, y: 1.3, z: target.gz };
    case 'doormat':
      return { icon: 'leave', x: DOORMAT.x + dwellingX(dwellingAt(playerAt(world, slot)!.x)), z: DOORMAT.z, y: 0.7 };
    case 'farmDoor':
      return { icon: 'home', ...farmDoor(target.farm), y: 2.1 };
    case 'farmBoard':
      return { icon: 'farm', x: plotX(plotAt(playerAt(world, slot)!.x)!) + FARM_BOARD.x, z: FARM_BOARD.z, y: 2 };
    case 'gate': {
      const from = regionOf(playerAt(world, slot)!.x);
      const home = from === 'farms' ? { x: plotX(plotAt(playerAt(world, slot)!.x)!) + FARM_EXIT.x, z: FARM_EXIT.z } : from === 'forest' ? FOREST_GATE : from === 'mountains' ? MOUNTAIN_GATE : BEACH_GATE;
      const gates = {
        village: { icon: 'home', ...home },
        beach: { icon: 'beachPath', ...(from === 'island' ? ISLAND_GATE : PLACES.beachGate) },
        island: from === 'reef' ? { icon: 'up' as const, ...LIGHT } : { icon: 'boat' as const, ...BEACH_BOAT },
        forest: { icon: 'forestPath', ...PLACES.forestGate },
        mountains: { icon: 'mountainPath', ...(from === 'cave' ? CAVE_EXIT : from === 'snow' ? SNOW_GATE : PLACES.mountainGate) },
        cave: { icon: 'cave', ...CAVE_MOUTH },
        snow: { icon: 'cableCar', ...CABLE_BASE },
        farms: { icon: 'farm', ...PLACES.farmGate },
      } as const;
      return { ...gates[target.to], y: 1.9 };
    }
    case 'stage':
      return { icon: PARTY_ICONS[festivalOf(world)!], x: STAGE.x, y: 2, z: STAGE.z };
    case 'parcel':
      return { icon: 'present', ...PARCELS[slot], y: 1.2 };
    case 'sledge':
      return { icon: 'sledge', ...SLEDGE_STAND, y: 1.9 };
    case 'wild': {
      const { x, z, trust, fed, known } = world.wild.find((a) => a.kind === target.id)!;
      return { icon: trust >= TRUST || known ? 'come' : fed ? 'heart' : (WILD[target.id].food.find((id) => packAt(world, slot).basket[id].normal > 0) ?? WILD[target.id].wish), x, y: 1.5, z };
    }
    case 'rock':
      return { icon: 'pickaxe', ...ORES[target.index]!, y: 1.7 };
    case 'child': {
      const { x, z } = playerAt(world, target.slot)!;
      return { icon: 'present', x, y: 2, z };
    }
    case 'clam':
      return { icon: CHESTS[target.index]!.kind === 'clam' ? 'pearl' : 'chest', ...CHESTS[target.index]!, y: 1.5 };
    case 'palm':
      return { icon: ISLAND_PALMS[target.index]!.fruit, ...ISLAND_PALMS[target.index]!, y: 2.1 };
    case 'mineCart':
      return { icon: 'mineCart', ...CARTS[target.hall]!, y: 1.8 };
    case 'tree':
      return { icon: 'wood', ...LOG_TREES[target.index]!, y: 2.3 };
    case 'insect': {
      const { x, z } = world.insects.find((i) => i.id === target.id)!;
      return { icon: 'net', x, y: 1.3, z };
    }
    case 'water': case 'line':
      return { icon: target.kind === 'line' ? 'fishBite' : 'rod', x: target.x, y: 0.7, z: target.z };
    case 'enter':
      // Something warm in the bakery can be seen from outside.
      return { icon: (target.place === 'bakery' && world.oven.find((item) => item.ticks === 0)?.id) || target.place, ...PLACES[target.place], y: 2.4 };
    case 'shop': case 'flowerShop': case 'workshop':
      return { icon: target.kind, ...COUNTERS[target.kind], y: 1.9 };
    case 'bargain':
      return { icon: world.bargain.item!, ...BARGAIN_STAND, y: 2 };
    case 'table':
      return { icon: BAKE_IDS.find((id) => packAt(world, slot).basket[id].normal > 0)!, ...BAKE_TABLES[target.index]!, y: 1.5 };
    case 'exit':
      return { icon: 'leave', ...INTERIORS[target.place].mat, y: 0.7 };
    case 'stand': {
      const { x, z, front } = STANDS.find((s) => s.id === target.id)!;
      return { icon: world.given.includes(target.id) ? 'look' : 'present', x, y: front ? 1.2 : 1.8, z };
    }
    case 'donationBox':
      return { icon: 'coin', ...DONATION_BOX, y: 1.8 };
    case 'museum':
      return { icon: 'museum', ...MUSEUM_DESK, y: 1.7 };
    case 'school':
      return { icon: 'star', ...SCHOOL_DESK, y: 1.6 };
    case 'lesson':
      return { icon: GAMES[target.game].icon, ...LESSON_SPOTS[target.game], y: 1.9 };
    case 'catalog': {

      const { x, z } = ROOMS[target.room % ROOMS.length]!.catalog;
      return { icon: 'catalog', x: x + dwellingX(Math.floor(target.room / ROOMS.length)), z, y: 1.8 };
    }
    case 'bakery':
      return { icon: world.oven.find((item) => item.ticks === 0)?.id ?? 'bakery', ...COUNTERS.bakery, y: 1.9 };
    default: {
      const icons = { crate: 'coin', animalStore: 'animalStore', decoCart: 'decoCart', ideaTree: 'ideas', bed: 'bed', wardrobe: 'wardrobe', homeDoor: 'home', chest: 'chest' } as const;
      const { x, z } = PLACES[target.kind];
      const house = target.kind === 'bed' || target.kind === 'wardrobe' ? dwellingX(dwellingAt(playerAt(world, slot)!.x)) : 0;
      return { icon: icons[target.kind], x: x + house, z, y: PLACE_HEIGHT[target.kind] };
    }
  }
}

function countInHand(pack: Pack, player: Player): string {
  if (player.held === 'carrot') return '∞';
  if (player.held === 'rod' || player.held === 'net' || player.held === 'pickaxe' || player.held === 'trowel') return '';
  if (player.held === 'bigSprinkler') return String(pack.bigSprinklers);
  const flower = FLOWER_IDS.find((id) => id === player.held);
  if (flower) return String(pack.flowerSeeds[flower]);
  if (player.held !== 'decoBox') return String(stockOf(pack, player.held as Parameters<typeof stockOf>[1]));
  return String(player.deco ? pack.decoBox[player.deco] : Object.values(pack.decoBox).reduce((sum, n) => sum + n, 0));
}

/** What one player sees on top of the village. */
export class Hud {
  readonly el: HTMLElement;
  private readonly coins = el('span', 'number');
  private readonly held = picture('');
  private readonly count = el('span', 'number');
  private readonly choices = el('div', 'choices');
  private readonly sky = el('div', 'sky', picture(icon('sun'), 'icon sun'), picture(icon('moon'), 'icon moon'));
  private readonly season = el('div', 'season');
  private readonly curtain = el('div', 'fade');
  private readonly action = el('div', 'action');
  private readonly bubble = el('div', 'bubble');
  private readonly catch = el('div', 'catch');
  private catchLeft = 0;
  private readonly notSaving = el('div', 'not-saving', picture(icon('notSaving')), el('span', 'label', TEXT.notSaving));
  private readonly wishes = new Map<string, HTMLElement>();
  private readonly hearts = el('span', 'number');
  private readonly rideStars = el('span', 'number');
  private readonly ride = el('div', 'holding ride', picture(icon('star')), this.rideStars);
  private readonly cosiness = el('span', 'cosiness', picture(icon('heart')), this.hearts);
  /** Whose half of the screen this is. */
  private readonly emblem = el('span', 'whose');
  private readonly purse = el('div', 'purse', this.emblem, picture(icon('coin')), this.coins, this.cosiness);
  /** Good news waits its turn. */
  private readonly cards: HTMLElement[] = [];
  private cardLeft = 0;
  private hint: { villager: string; left: number } | null = null;
  private shown = { held: '', action: '', choices: '', coins: 0, cosy: 0, calendar: -1, mark: '' };

  constructor(private readonly slot: Slot, private readonly locate: Locate, private readonly doButton: (device: DeviceId | null) => string) {
    this.el = el('div', 'hud', this.curtain, this.purse, this.sky, this.season, this.action, this.bubble, this.catch, this.notSaving, el('div', 'hand', this.choices, el('div', 'holding', this.held, this.count), this.ride));
  }

  /** Going in or out of the house. */
  fade(): void {
    animate(this.curtain, 'now');
  }

  /** Holds up what was just caught. */
  showCatch(id: IconName, golden = false, text = ''): void {
    this.catchLeft = CATCH_SECONDS;
    this.catch.replaceChildren(picture(icon(id)), ...(text ? [el('span', 'stock', text)] : []));
    this.catch.classList.toggle('golden', golden);
  }

  greet(villager: string, hint: Hint): void {
    this.hint = { villager, left: HINT_SECONDS };
    this.bubble.replaceChildren(picture(icon(HINTS[hint].icon)), el('span', 'label', TEXT[HINTS[hint].text]));
    animate(this.bubble, 'pop');
  }

  /** Shows good news in the middle of the view for a moment. */
  showCard(icons: IconName[], text: TextKey, number = ''): void {
    const pictures = icons.map((name) => picture(icon(name)));
    this.cards.push(el('div', 'card', ...pictures, number ? el('div', 'number', number) : null, el('span', 'label', TEXT[text])));
  }

  /** The same news twice in a row is shown once. */
  showCardOnce(icons: IconName[], text: TextKey, number = ''): void {
    if (this.cards.at(-1)?.querySelector('.label')?.textContent !== TEXT[text]) this.showCard(icons, text, number);
  }

  /** After a night the news about yesterday's party is old. */
  forgetParties(): void {
    const old = new Set<string>([TEXT.partyTomorrow, TEXT.springParty, TEXT.summerParty, TEXT.autumnParty, TEXT.winterParty]);
    for (const card of [...this.cards]) {
      if (!old.has(card.querySelector('.label')!.textContent!)) continue;
      card.remove();
      this.cards.splice(this.cards.indexOf(card), 1);
    }
  }

  private runCards(seconds: number): void {
    const card = this.cards[0];
    if (!card) return;
    if (card.parentElement !== this.el) {
      this.el.append(card);
      this.cardLeft = CARD_SECONDS;
    } else if ((this.cardLeft -= seconds) <= 0) {
      card.remove();
      this.cards.shift();
    }
  }

  setSaving(status: SaveStatus): void {
    this.notSaving.classList.toggle('shown', status === 'notSaving');
  }

  update(world: World, seconds: number, device: DeviceId | null, busy: boolean): void {
    const player = playerAt(world, this.slot);
    this.el.classList.toggle('hidden', !player);
    if (!player) return;
    const pack = packOf(world, player);
    const self = world.avatars.find((avatar) => avatar.id === player.avatarId);
    const mark = self ? `${self.emblem},${self.color}` : '';
    if (self && mark !== this.shown.mark) this.emblem.replaceChildren(emblemMark(self));
    this.shown.mark = mark;
    if (pack.coins !== this.shown.coins) animate(this.purse, pack.coins > this.shown.coins ? 'pop' : 'dip');
    this.shown.coins = pack.coins;
    setText(this.coins, String(pack.coins));

    // On a sledge both hands are busy: there the stars count.
    this.el.classList.toggle('sledging', player.sledge !== null);
    if (player.sledge) setText(this.rideStars, String(player.sledge.stars.length));
    const inHand = player.deco ?? player.held;
    if (this.shown.held !== inHand) {
      this.shown.held = inHand;
      this.held.innerHTML = icon(inHand);
      this.held.setAttribute('aria-label', TEXT[inHand]);
      animate(this.held, 'pop');
    }
    setText(this.count, countInHand(pack, player));
    if (world.cosy.length !== this.shown.cosy) {
      this.shown.cosy = world.cosy.length;
      setText(this.hearts, String(world.cosy.length));
      this.cosiness.classList.toggle('shown', world.cosy.length > 0);
      animate(this.cosiness, 'pop');
    }
    const choices = heldChoices(world, pack);
    const key = `${choices.join()}|${player.held}`;
    if (key !== this.shown.choices) {
      this.shown.choices = key;
      // Half a screen has room for so many; the rest comes into view while choosing.
      const from = Math.max(0, Math.min(choices.indexOf(player.held) - (MAX_CHOICES >> 1), choices.length - MAX_CHOICES));
      this.choices.replaceChildren(...(choices.length > 1 ? choices.slice(from, from + MAX_CHOICES) : []).map((c) => picture(icon(c), c === player.held ? 'icon chosen' : 'icon')));
    }

    const day = world.clock / DAY;
    this.sky.style.setProperty('--turn', `${(day - 0.5) * 360}deg`);

    if (world.calendar !== this.shown.calendar) {
      this.shown.calendar = world.calendar;
      const [season, today] = [seasonOf(world), seasonDay(world)];
      const dots = Array.from({ length: SEASON_DAYS }, (_, i) => el('span', `dot${i < today ? ' past' : i === today ? ' now' : ''}${i === SEASON_DAYS - 1 ? ' party' : ''}`));
      this.season.replaceChildren(picture(icon(season)), el('span', 'dots', ...dots));
      this.season.setAttribute('aria-label', TEXT[season]);
    }

    const target = busy || player.inBed ? null : findTarget(world, this.slot);
    this.showAction(world, target, device);

    if (this.hint && (this.hint.left -= seconds) <= 0) this.hint = null;
    const speaker = this.hint && world.villagers.find((v) => v.id === this.hint!.villager);
    this.moveTo(this.bubble, speaker ? this.locate(this.slot, speaker.x, 2.1, speaker.z) : null);
    this.showWishes(world, player, busy ? 'all' : target?.kind === 'villager' ? target.id : (speaker?.id ?? ''));
    this.catchLeft -= seconds;
    this.moveTo(this.catch, this.catchLeft > 0 ? this.locate(this.slot, player.x, 1.9, player.z) : null);
    this.runCards(seconds);
  }

  /** Small thought bubbles above villagers nearby, except the one who has another bubble. */
  private showWishes(world: World, player: Player, except: string): void {
    for (const { id, x, z } of world.villagers) {
      const { wish } = world.friends[id];
      let bubble = this.wishes.get(id);
      if (!bubble) {
        bubble = el('div', 'wish-bubble', el('span', ''));
        this.wishes.set(id, bubble);
        this.el.prepend(bubble);
      }
      const near = wish && except !== 'all' && except !== id && Math.hypot(x - player.x, z - player.z) < WISH_DISTANCE;
      const at = near ? this.locate(this.slot, x, 2.05, z) : null;
      this.moveTo(bubble, this.inView(at) ? at : null);
      if (!wish) continue;
      const key = `${wish.item}${wish.count}`;
      bubble.classList.toggle('ready', inBasket(packOf(world, player), wish.item) >= wish.count);
      if (bubble.dataset.wish === key) continue;
      bubble.dataset.wish = key;
      bubble.firstElementChild!.replaceChildren(picture(icon(wish.item)), String(wish.count));
    }
  }

  private inView(at: { x: number; y: number } | null): boolean {
    const { left, top, width } = this.el.getBoundingClientRect();
    return at !== null && at.x > left - 40 && at.x < left + width + 40 && at.y > top - 40;
  }

  private showAction(world: World, target: Target, device: DeviceId | null): void {
    const speaking = target?.kind === 'villager' && this.hint?.villager === target.id;
    // Between bites there is nothing to press.
    if (!target || speaking || this.catchLeft > 0 || (target.kind === 'line' && !target.bites)) {
      this.moveTo(this.action, null);
      return;
    }
    const { icon: name, x, y, z } = targetPicture(world, this.slot, target);
    const button = this.doButton(device);
    const key = `${name}|${device}|${button}`;
    if (key !== this.shown.action) {
      this.shown.action = key;
      this.action.replaceChildren(picture(icon(name)), el('span', device?.startsWith('pad') ? 'key pad' : 'key', button));
    }
    const at = this.locate(this.slot, x, y, z);
    // While everybody looks at the new neighbour, the target can be out of view.
    this.moveTo(this.action, this.inView(at) ? at : null);
  }

  /** Places something by page position, or hides it. */
  private moveTo(element: HTMLElement, at: { x: number; y: number } | null): void {
    element.classList.toggle('shown', at !== null);
    if (!at) return;
    const { left, top, width } = this.el.getBoundingClientRect();
    const x = Math.max(70, Math.min(at.x - left, Math.max(70, width - 70)));
    element.style.transform = `translate(${x.toFixed(1)}px, ${Math.max(90, at.y - top).toFixed(1)}px)`;
  }
}
