import { TRUST, WILD } from './data/wild';
import { randomAvatar } from './data/avatars';
import { ALL_EGGS_COINS, EGGS } from './data/festivals';
import { HELP_HEARTS } from './data/friends';
import { TEXT } from './data/en';
import { SEASONS } from './data/seasons';
import { type DrawTarget, Game } from './game';
import { type Action, buttonName } from './input/bindings';
import type { DeviceId, DeviceState } from './input/device';
import type { InputFrame, InputManager, SlotInput } from './input/manager';
import type { Portraits } from './render/portraits';
import { SaveError, WELCOME_COINS, welcomeBack } from './save/format';
import { SaveSession } from './save/session';
import type { SaveSlot, SaveStore } from './save/store';
import type { Settings } from './settings';
import type { GameEvent } from './sim/step';
import type { Avatar, Slot, World, FriendId } from './sim/types';
import { HELP_COINS } from './sim/farming';
import { packOf, stockList } from './sim/packs';
import { freeMark } from './sim/players';
import { createWorld } from './sim/world';
import { AnimalCard } from './ui/animalCard';
import { AnimalStoreScreen } from './ui/animalStore';
import type { IconName } from './ui/icons';
import { BakeryScreen } from './ui/bakery';
import { FarmScreen } from './ui/farm';
import { MuseumScreen } from './ui/museum';
import { FlowerShopScreen } from './ui/flowerShop';
import { WorkshopScreen } from './ui/workshop';
import { SchoolScreen } from './ui/school';
import type { SoundName } from './audio/sounds';
import { FriendCard } from './ui/friend';
import { CatalogScreen, DecoBoxScreen, DecoCard, DecoCartScreen } from './ui/decorating';
import { CharacterScreen } from './ui/characters';
import { ControlsScreen } from './ui/controls';
import { el, picture, pressDo, setText } from './ui/dom';
import { Hud, PARTY_ICONS } from './ui/hud';
import { PartyScreen } from './ui/party';
import { icon } from './ui/icons';
import { IdeaTreeScreen } from './ui/ideaTree';
import type { FullScreenSwitch } from './fullscreen';
import { type Screen, StickSteps } from './ui/menu';
import { ParentsScreen } from './ui/parents';
import { PauseScreen, type PausePick } from './ui/pause';
import { SellScreen } from './ui/sell';
import { ShopScreen } from './ui/shop';
import { TreatScreen } from './ui/treat';
import { TitleScreen } from './ui/title';
import { WardrobeScreen } from './ui/wardrobe';
import { ChestScreen, GiveScreen, stockIcon } from './ui/exchange';

export type AppScene = DrawTarget;

interface Options {
  root: HTMLElement;
  scene: AppScene;
  input: InputManager;
  store: SaveStore | null;
  settings: Settings;
  portraits: Portraits;
  now?: () => number;
  graphicsCard?: string;
  fullScreen?: FullScreenSwitch;
}

const SLOTS: Slot[] = [0, 1];
/** Worth saving at once. */
/** What a good and a best friend do. A best friend's hat is announced as a gift. */
const HELP_ICONS: Record<FriendId, IconName[]> = {
  shopkeeper: ['seedBag'], gardener: ['can', 'bigCan'], child: ['basket', 'coin'], newcomer: ['chicken', 'rainbow'], baker: ['bread'], curator: ['scallop', 'rod'], florist: ['redFlower'], teacher: ['present'], smith: ['wood', 'stone'],
};
const HOME_ICONS = { newcomer: 'home', baker: 'bakery', curator: 'museum', florist: 'flowerShop', teacher: 'school', smith: 'workshop' } as const;
const PRECIOUS = new Set<GameEvent['type']>(['ideaBought', 'sprinklerPlaced', 'villagerArrived', 'gift', 'morning', 'animalBought', 'animalReturned', 'decoBought', 'giftPiece', 'gifted', 'wishGranted', 'baking', 'bakeTaken', 'restyled', 'farmGrown', 'farmPainted', 'donated', 'donations', 'flowerBought', 'bouquetTied', 'lessonDone', 'crafted', 'wildFed', 'animalJoined', 'snowmanMade', 'parcelOpened', 'allEggs']);

/** One player's part of the screen: what they see, and the menu they have open. */
class Half {
  readonly el: HTMLElement;
  readonly hud: Hud;
  readonly steps = new StickSteps();
  screen: Screen | null = null;
  private lostPanel: HTMLElement | null = null;
  private device: DeviceId | null = null;

  constructor(readonly slot: Slot, scene: AppScene, private readonly settings: Settings) {
    this.hud = new Hud(slot, (s, x, y, z) => scene.screenPosition(s, x, y, z), (device) => buttonName(settings.keys, device, 'do'));
    this.el = el('div', 'half', this.hud.el);
    this.el.dataset.slot = String(slot);
  }

  /** Shows the buttons of the device in this player's hands, also in a menu that is open already. */
  useLabels(device: DeviceId | null): void {
    if (device === this.device) return;
    this.device = device;
    for (const cap of this.el.querySelectorAll<HTMLElement>('[data-action]')) setText(cap, buttonName(this.settings.keys, device, cap.dataset.action as Action));
  }

  open(screen: Screen): void {
    this.close();
    this.screen = screen;
    this.el.append(screen.el);
  }

  close(): void {
    this.screen?.el.remove();
    this.screen?.dispose?.();
    this.screen = null;
  }

  setLost(lost: boolean): void {
    if (lost === (this.lostPanel !== null)) return;
    this.lostPanel?.remove();
    this.lostPanel = lost ? el('div', 'lost', picture(icon('padLost')), el('span', 'label', TEXT.controllerLost)) : null;
    if (this.lostPanel) this.el.append(this.lostPanel);
  }
}

/** Storage can stumble for a moment, so it gets a second chance. */
const twice = <T>(action: () => Promise<T>): Promise<T> => action().catch(action);

function merge(devices: Pick<DeviceState, 'x' | 'z' | 'pressed' | 'held'>[]): SlotInput {
  const strongest = [...devices].sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))[0];
  return {
    device: null,
    connected: true,
    x: strongest?.x ?? 0,
    z: strongest?.z ?? 0,
    pressed: new Set(devices.flatMap((d) => [...d.pressed])),
    held: new Set(devices.flatMap((d) => [...d.held])),
  };
}

/** From title to village and back: who plays, which menu is open, and when to save. */
export class App {
  readonly game: Game;
  /** Called with everything that happened, for sound and effects. */
  onEvents: (events: GameEvent[]) => void = () => {};
  /** Called for sounds that belong to a menu, not to the village. */
  onSound: (name: SoundName) => void = () => {};
  /** Called when any button goes down; browsers only allow sound after that. */
  onAnyPress: () => void = () => {};
  /** Called on every picture in which someone presses, holds or steers. */
  onPlaying: () => void = () => {};
  private readonly halves = new Map<Slot, Half>();
  /** Title, pause or parents: something for the whole screen. */
  private whole: { screen: Screen; steps: StickSteps } | null = null;
  private session: SaveSession | null = null;
  private present = false;
  private busy = false;
  /** Who chose the village; nobody yet after a click. */
  private lastPresser: DeviceId | null = null;
  /** Invites a second player. */
  private readonly joinIn = pressDo('join-in', TEXT.joinIn);
  private last: number | null = null;
  private readonly now: () => number;

  constructor(private readonly options: Options) {
    this.now = options.now ?? Date.now;
    options.root.addEventListener('pointerdown', () => (this.lastPresser = null), true);
    options.root.append(this.joinIn);
    this.game = new Game(createWorld(1), options.scene, options.input);
    this.game.onEvents((events) => this.handleEvents(events));
    this.game.acceptsInput = (slot) => !this.whole && !this.halves.get(slot)?.screen;
    this.game.viewers = () => [...this.halves.keys()].sort();
  }

  get world(): World {
    return this.game.world;
  }

  // --- Title -----------------------------------------------------------------

  async showTitle(): Promise<void> {
    this.session = null;
    for (const slot of SLOTS) this.removeHalf(slot);
    this.game.world = createWorld(Math.floor(this.now()) % 1000);
    this.game.loop.paused = false;
    const { store } = this.options;
    const slots = store ? await twice(() => store.list()).catch(() => []) : [];
    this.openWhole(
      new TitleScreen(slots, (pick) => {
        if (pick === 'parents') this.showParents();
        else if (pick === 'controls') this.showControls(() => void this.showTitle());
        else void this.startVillage(pick);
      }, this.options.fullScreen),
    );
  }

  private showControls(onClose: () => void): void {
    const { settings, input } = this.options;
    this.openWhole(new ControlsScreen(settings, (listener) => input.captureKey(listener), onClose));
  }

  /** The button this player uses to go back. */
  private backButton(slot: Slot): string {
    return buttonName(this.options.settings.keys, this.options.input.deviceOf(slot), 'hop');
  }

  /** The buttons this player uses to change a colour. */
  private colorButtons(slot: Slot): (action: 'prev' | 'next') => string {
    return (action) => buttonName(this.options.settings.keys, this.options.input.deviceOf(slot), action);
  }

  private showParents(): void {
    this.openWhole(
      new ParentsScreen({
        store: this.options.store,
        graphicsCard: this.options.graphicsCard ?? '?',
        onTyping: (on) => this.options.input.setTyping(on),
        onClose: () => void this.showTitle(),
      }),
    );
  }

  private async startVillage(slot: SaveSlot): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      let { store } = this.options;
      let loaded: Awaited<ReturnType<SaveStore['load']>> = null;
      try {
        if (store) loaded = await twice(() => store!.load(slot));
      } catch (error) {
        console.warn('Cannot open village', error);
        if (error instanceof SaveError) return await this.showTitle();
        // There may be a village here that cannot be read now: play, but never write over it.
        store = null;
      }
      this.game.world = loaded?.file.world ?? createWorld(Math.floor(this.now()));
      this.present = loaded !== null && welcomeBack(this.world, loaded.file.savedAt, this.now());
      this.session = new SaveSession(store, slot, () => this.options.scene.takePicture());
      this.session.onStatus((status) => this.halves.forEach((half) => half.hud.setSaving(status)));
      this.game.loop.paused = true;
      this.closeWhole();
      if (this.lastPresser) this.options.input.assign(this.lastPresser, 0);
      else this.options.input.expect(0);
      this.addHalf(0);
      this.chooseCharacter(0);
    } finally {
      this.busy = false;
    }
  }

  // --- Joining and leaving ---------------------------------------------------

  private addHalf(slot: Slot): Half {
    const half = new Half(slot, this.options.scene, this.options.settings);
    if (this.session) half.hud.setSaving(this.session.status);
    this.halves.set(slot, half);
    this.options.root.append(half.el);
    this.layout();
    return half;
  }

  private removeHalf(slot: Slot): void {
    const half = this.halves.get(slot);
    half?.close();
    half?.el.remove();
    this.halves.delete(slot);
    this.options.input.release(slot);
    this.layout();
  }

  private layout(): void {
    this.options.root.classList.toggle('two', this.halves.size === 2);
  }

  private chooseCharacter(slot: Slot): void {
    const playing = new Set(this.world.players.map((p) => p.avatarId));
    this.halves.get(slot)?.open(
      new CharacterScreen(this.world.avatars, playing, this.options.portraits, (pick) => {
        if (pick === 'back') void this.leave(slot);
        else if (pick === 'new') this.dressNewcomer(slot);
        else this.join(slot, pick);
      }, () => this.backButton(slot)),
    );
  }

  private dressNewcomer(slot: Slot): void {
    const { avatars } = this.world;
    const random = randomAvatar(Math.random, crypto.randomUUID());
    const look = { ...random, emblem: freeMark(avatars, 'emblem', random.emblem), color: freeMark(avatars, 'color', random.color) };
    this.halves.get(slot)?.open(
      new WardrobeScreen(look, this.world.gifts, this.options.portraits, (chosen) => {
        if (chosen) this.join(slot, chosen);
        else this.chooseCharacter(slot);
      }, Math.random, this.colorButtons(slot), avatars),
    );
  }

  private join(slot: Slot, avatar: Avatar): void {
    this.halves.get(slot)?.close();
    this.game.send({ type: 'join', slot, avatar });
    this.game.step();
    if (!this.world.players.some((p) => p.slot === slot)) {
      // The other child picked the same character a moment earlier.
      this.chooseCharacter(slot);
      return;
    }
    if (!this.whole) this.game.loop.paused = false;
    if (this.present) {
      this.present = false;
      this.halves.get(slot)?.hud.showCard(['present', 'coin'], 'welcomeBack', `+${WELCOME_COINS}`);
      this.options.scene.everyoneWaves?.();
    }
    // Such as everything from before each child had their own things.
    const empty = stockList(packOf(this.world, { avatarId: avatar.id })).length === 0;
    if (empty && stockList(this.world.chest).length > 0) this.halves.get(slot)?.hud.showCard(['chest', 'basket'], 'inTheChest');
    void this.save();
  }

  private async leave(slot: Slot): Promise<void> {
    this.game.send({ type: 'leave', slot });
    this.game.step();
    this.removeHalf(slot);
    if (this.halves.size === 0) await this.goHome();
    else this.updatePause();
  }

  private async goHome(): Promise<void> {
    this.game.loop.paused = true;
    await this.save();
    await this.showTitle();
  }

  save(): Promise<void> {
    // Without characters nothing has happened yet.
    if (!this.session || this.world.avatars.length === 0) return Promise.resolve();
    return this.session.saveNow(this.world, this.now());
  }

  // --- Menus for everybody ---------------------------------------------------

  private openWhole(screen: Screen): void {
    this.closeWhole();
    this.whole = { screen, steps: new StickSteps() };
    this.options.root.append(screen.el);
  }

  private closeWhole(): void {
    this.whole?.screen.el.remove();
    this.whole?.screen.dispose?.();
    this.whole = null;
  }

  private updatePause(): void {
    this.game.loop.paused = this.whole !== null || this.world.players.length === 0;
  }

  private pause(slot: Slot): void {
    const pick = (choice: PausePick) => {
      this.closeWhole();
      if (choice === 'controls') return this.showControls(() => this.pause(slot));
      this.updatePause();
      if (choice === 'leave') void this.leave(slot);
      if (choice === 'home') void this.goHome();
      if (choice === 'wardrobe') this.openWardrobe(slot);
    };
    this.openWhole(new PauseScreen(this.options.settings, pick, this.options.fullScreen));
    this.updatePause();
    void this.save();
  }

  private openWardrobe(slot: Slot): void {
    const id = this.world.players.find((p) => p.slot === slot)?.avatarId;
    const avatar = this.world.avatars.find((a) => a.id === id);
    if (!avatar) return;
    this.halves.get(slot)?.open(
      new WardrobeScreen(avatar, this.world.gifts, this.options.portraits, (look) => {
        if (!look) return;
        this.game.send({ type: 'saveAvatar', slot, avatar: look });
        this.game.step();
        void this.save();
      }, Math.random, this.colorButtons(slot), this.world.avatars.filter((other) => other.id !== id)),
    );
  }

  // --- Every frame -----------------------------------------------------------

  frame(nowMs: number): void {
    const seconds = this.last === null ? 0 : Math.min(0.25, (nowMs - this.last) / 1000);
    this.last = nowMs;
    const [only] = this.halves.keys();
    this.options.input.alone = this.halves.size === 1 && only !== undefined ? { slot: only, choosing: this.world.players.length === 0 } : null;
    const input = this.options.input.poll(nowMs);
    this.halves.forEach((half, slot) => half.useLabels(input.slots[slot].device));
    const presser = input.devices.find((d) => d.pressed.size > 0);
    if (presser) this.onAnyPress();
    if (input.devices.some((d) => d.x || d.z || d.pressed.size > 0 || d.held.size > 0)) this.onPlaying();
    // Decided before menus react, so closing a menu does not also make the character hop.
    const walking = { slots: input.slots, free: SLOTS.map((slot) => this.game.acceptsInput(slot)) };
    this.connect(input);
    const waiting = input.devices.some((d) => d.id.startsWith('pad') && !SLOTS.some((slot) => this.options.input.deviceOf(slot) === d.id));
    // A controller stays hidden until its first press, so at the start everybody is invited.
    const starting = this.world.players.length === 0;
    this.joinIn.classList.toggle('shown', (waiting || starting) && !this.whole && this.halves.size === 1);
    if (this.whole) this.runWhole(input, seconds);
    else this.runHalves(input, seconds);
    this.game.control(walking.slots, walking.free);
    // Before drawing: the photo for the save uses the same canvas.
    if (this.session && this.world.players.length > 0) this.session.tick(this.world, this.now());
    this.game.loop.frame(nowMs);
    this.halves.forEach((half, slot) => {
      const menu = this.whole !== null || half.screen !== null;
      half.hud.update(this.world, seconds, input.slots[slot].device, menu);
    });
  }

  private connect(input: InputFrame): void {
    if (!this.session) return;
    for (const slot of input.lost) {
      const half = this.halves.get(slot);
      if (!half) continue;
      half.close();
      if (this.world.players.some((p) => p.slot === slot)) half.setLost(true);
      else void this.leave(slot);
    }
    for (const slot of input.resumed) this.halves.get(slot)?.setLost(false);
    if (this.whole) return;
    for (const device of input.joinRequests) {
      const slot = SLOTS.find((s) => !this.halves.has(s));
      if (slot === undefined) return;
      this.options.input.assign(device, slot);
      this.addHalf(slot);
      this.chooseCharacter(slot);
    }
  }

  private runWhole(input: InputFrame, seconds: number): void {
    const { screen, steps } = this.whole!;
    const devices = this.session ? input.slots : input.devices;
    // Some controllers also press keys; then the controller is what the player holds.
    const starter = [...input.devices].reverse().find((d) => d.held.has('do') || d.pressed.has('do'));
    if (starter) this.lastPresser = starter.id;
    const result = screen.handle(steps.read(merge(devices), seconds));
    if (this.whole?.screen !== screen) return;
    if (result === 'close') this.closeWhole();
    else screen.refresh(seconds);
  }

  private runHalves(input: InputFrame, seconds: number): void {
    for (const [slot, half] of [...this.halves]) {
      const state = input.slots[slot];
      const { screen } = half;
      if (!screen) {
        if (state.pressed.has('pause') && this.world.players.some((p) => p.slot === slot)) {
          this.pause(slot);
          return;
        }
        continue;
      }
      const heard = half.steps.read(state, seconds);
      if (heard.pressed.has('pause')) heard.pressed = new Set([...heard.pressed, 'hop']);
      const result = screen.handle(heard);
      if (half.screen !== screen) continue;
      if (result === 'close') half.close();
      else screen.refresh(seconds);
    }
  }

  /** Characters who were told about their farm since the game was opened. */
  private readonly sawFarm = new Set<string>();

  private handleEvents(events: GameEvent[]): void {
    for (const event of events) {
      if (event.type === 'greeted') this.halves.get(event.slot)?.hud.greet(event.villager, event.hint);
      if (event.type === 'gift') this.halves.forEach((half) => half.hud.showCard(['present', 'hat'], 'newHat'));
      if (event.type === 'wentIn' || event.type === 'wentOut' || event.type === 'travelled' || event.type === 'rode' || event.type === 'sledging' || event.type === 'slid') this.halves.get(event.slot)?.hud.fade();
      if (event.type === 'travelled' && event.to === 'farms') {
        const { avatarId } = this.world.players.find((p) => p.slot === event.slot)!;
        if (!this.sawFarm.has(avatarId)) this.halves.get(event.slot)?.hud.showCard(['farm', 'heart'], 'yourFarm');
        this.sawFarm.add(avatarId);
      }
      if (event.type === 'harvested' && event.extra) this.halves.get(event.slot)?.hud.showCatch(event.crop, event.golden, '2');
      if (event.type === 'harvested' && event.helped) this.halves.get(event.slot)?.hud.showCatch('coin', false, `+${HELP_COINS}`);
      if (event.type === 'moved' && event.to === 'friend') this.halves.forEach((half, slot) => slot !== event.slot && half.hud.showCatch(stockIcon(event.key), false, `+${event.count}`));
      if (event.type === 'newSeason') this.halves.forEach((half) => half.hud.showCard([event.season, ...SEASONS[event.season].crops], 'growsWell', TEXT[event.season]));
      if (event.type === 'morning') this.halves.forEach((half) => half.hud.forgetParties());
      if (event.type === 'partyTomorrow') this.halves.forEach((half) => half.hud.showCard(['flag', PARTY_ICONS[event.season]], 'partyTomorrow'));
      if (event.type === 'party') this.halves.forEach((half) => half.hud.showCard(['flag', PARTY_ICONS[event.season]], `${event.season}Party`));
      if (event.type === 'eggFound') this.halves.get(event.slot)?.hud.showCatch('paintedEgg', false, `${event.found}/${EGGS}`);
      if (event.type === 'allEggs') this.halves.forEach((half) => half.hud.showCard(['paintedEgg', 'coin'], 'allEggs', `+${ALL_EGGS_COINS}`));
      if (event.type === 'eggsLeft') this.halves.get(event.slot)?.hud.showCardOnce(['paintedEgg'], 'eggsLeft', `${this.world.party.found}/${EGGS}`);
      if (event.type === 'rocketsWait') this.halves.get(event.slot)?.hud.showCardOnce(['moon', 'partyRocket'], 'rocketsWait');
      if (event.type === 'soupAdded') this.halves.get(event.slot)?.hud.showCatch(event.crop);
      if (event.type === 'soupEaten') this.halves.get(event.slot)?.hud.showCatch('soupBowl');
      if (event.type === 'parcelOpened') this.halves.get(event.slot)?.hud.showCard(['present', event.present], 'forYou');
      if (event.type === 'giftPiece') this.halves.forEach((half) => half.hud.showCard(['present', event.kind], 'newPiece'));
      if (event.type === 'villagerArrived') this.halves.forEach((half) => half.hud.showCard([HOME_ICONS[event.id], 'heart'], 'newFriend'));
      if (event.type === 'friendsHelped') this.halves.forEach((half) => half.hud.showCard(['heart', ...event.helps], 'friendsHelped'));
      if (event.type === 'heart') {
        const help = HELP_ICONS[event.villager][HELP_HEARTS.findIndex((hearts) => hearts === event.hearts)];
        if (help) this.halves.forEach((half) => half.hud.showCard(['heart', help], 'helpsNow'));
      }
      if (event.type === 'flowersMixed') this.halves.forEach((half) => half.hud.showCard([...new Set(event.flowers.map((f) => f.kind))], 'newFlower'));
      if (event.type === 'wishGranted') this.halves.get(event.slot)?.hud.showCard([event.present, 'coin'], 'thanks', String(event.coins));
      if (event.type === 'found') {
        const hud = this.halves.get(event.slot)?.hud;
        if (event.first) hud?.showCard([event.id, 'museum'], 'newFind', TEXT[event.id]);
        else hud?.showCatch(event.id, event.golden);
      }
      if (event.type === 'admired') this.halves.get(event.slot)?.hud.showCatch(event.id, false, TEXT[event.id]);
      if (event.type === 'ate') this.halves.get(event.slot)?.hud.showCatch(event.id);
      if (event.type === 'donations') this.halves.get(event.slot)?.hud.showCatch('coin', false, `+${event.coins}`);
      if (event.type === 'lessonDone') this.halves.get(event.slot)?.hud.showCatch('star', false, String(event.stars));
      if (event.type === 'slid') this.halves.get(event.slot)?.hud.showCard(['sledge', 'star', 'coin'], 'whatARide', `+${event.coins}`);
      if (event.type === 'wildWish') this.halves.get(event.slot)?.hud.showCardOnce([event.kind, WILD[event.kind].wish], 'wouldLike');
      if (event.type === 'wildFed') this.halves.get(event.slot)?.hud.showCard([event.kind, 'heart'], 'likesYou', `${event.trust}/${TRUST}`);
      if (event.type === 'villageFull') this.halves.get(event.slot)?.hud.showCardOnce(['home', 'sad'], 'villageFull');
      if (event.type === 'foraged') this.halves.get(event.slot)?.hud.showCatch(event.id);
      if (event.type === 'shaken' && event.fruit) this.halves.get(event.slot)?.hud.showCatch(event.fruit);
      if (event.type === 'knocked' && event.log) this.halves.get(event.slot)?.hud.showCatch('wood');
      if (event.type === 'mined' && event.stone) this.halves.get(event.slot)?.hud.showCatch('stone');
      if (event.type === 'cartCame') this.halves.get(event.slot)?.hud.showCard(event.crops > 0 ? ['collectCart', 'basket'] : ['collectCart', 'sprout'], event.crops > 0 ? 'cartBrought' : 'nothingRipe', event.crops > 0 ? `+${event.crops}` : '');
      if (event.type === 'bakeTaken') this.halves.get(event.slot)?.hud.showCard(event.items, 'warm');
      if (event.type === 'animalBought' || event.type === 'animalJoined') {
        const name = this.world.animals.find((a) => a.id === event.animal)?.name;
        this.halves.get(event.slot)?.hud.showCard([event.kind, 'heart'], 'newAnimal', name);
      }
      if (event.type !== 'openMenu') continue;
      const half = this.halves.get(event.slot);
      const world = () => this.world;
      const back = () => this.backButton(event.slot);
      const send = (command: Parameters<Game['send']>[0]) => this.game.send(command);
      if (event.menu === 'farm') half?.open(new FarmScreen(world, send, event.slot, back));
      if (event.menu === 'chest') half?.open(new ChestScreen(world, send, event.slot, back));
      if (event.menu === 'give') half?.open(new GiveScreen(world, send, event.slot, back));
      if (event.menu === 'sell') half?.open(new SellScreen(world, send, event.slot, back));
      if (event.menu === 'shop') half?.open(new ShopScreen(world, send, event.slot, back));
      if (event.menu === 'animalStore') half?.open(new AnimalStoreScreen(world, send, event.slot, back));
      if (event.menu === 'decoCart') half?.open(new DecoCartScreen(world, send, event.slot, back));
      if (event.menu === 'decoBox') half?.open(new DecoBoxScreen(world, send, event.slot, back));
      if (event.menu === 'deco') half?.open(new DecoCard(world, send, event.slot, event.deco, back));
      if (event.menu === 'animal') half?.open(new AnimalCard(world, send, event.slot, event.animal, back));
      if (event.menu === 'bakery') half?.open(new BakeryScreen(world, send, event.slot, back));
      if (event.menu === 'museum') half?.open(new MuseumScreen(world, send, event.slot, back));
      if (event.menu === 'flowerShop') half?.open(new FlowerShopScreen(world, send, event.slot, back));
      if (event.menu === 'school') half?.open(new SchoolScreen(world, send, event.slot, back, (name) => this.onSound(name)));
      if (event.menu === 'lesson') half?.open(new SchoolScreen(world, send, event.slot, back, (name) => this.onSound(name), undefined, event.game));
      if (event.menu === 'workshop') half?.open(new WorkshopScreen(world, send, event.slot, back));
      if (event.menu === 'treat') half?.open(new TreatScreen(world, send, event.slot, back));
      if (event.menu === 'party') half?.open(new PartyScreen(world, send, event.slot, back));
      if (event.menu === 'catalog') half?.open(new CatalogScreen(world, send, event.slot, event.room, back));
      if (event.menu === 'friend') half?.open(new FriendCard(world, send, event.slot, event.villager, this.options.portraits, back));
      if (event.menu === 'ideas') half?.open(new IdeaTreeScreen(world, send, event.slot, back));
      if (event.menu === 'wardrobe') this.openWardrobe(event.slot);
    }
    this.onEvents(events);
    if (events.some((event) => PRECIOUS.has(event.type) || (event.type === 'found' && event.first))) void this.save();
  }
}
