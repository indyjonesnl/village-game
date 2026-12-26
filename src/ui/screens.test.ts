// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest';
import { IDEAS } from '../data/ideas';
import { TEXT } from '../data/en';
import type { SlotInput } from '../input/manager';
import { Settings } from '../settings';
import { mine, testAvatar } from '../sim/testing';
import { sellBasket, sellOne } from '../sim/economy';
import { type Command, step } from '../sim/step';
import type { Avatar } from '../sim/types';
import { createWorld } from '../sim/world';
import { CharacterScreen } from './characters';
import { ControlsScreen } from './controls';
import { Hud } from './hud';
import { IdeaTreeScreen } from './ideaTree';
import { MenuGrid, type MenuInput, type MenuItem, StickSteps } from './menu';
import { PauseScreen } from './pause';
import { BakeryScreen } from './bakery';
import { FriendCard } from './friend';
import { CatalogScreen, DecoBoxScreen, DecoCard, DecoCartScreen } from './decorating';
import { AnimalCard } from './animalCard';
import { FarmScreen } from './farm';
import { AnimalStoreScreen } from './animalStore';
import { FIND_IDS } from '../data/finds';
import { PRODUCT_IDS } from '../sim/economy';
import { FlowerShopScreen } from './flowerShop';
import { PairsGame, TuneGame } from './lessons';
import { MuseumScreen } from './museum';
import { WorkshopScreen } from './workshop';
import { SchoolScreen } from './school';
import { PartyScreen } from './party';
import { TreatScreen } from './treat';
import { CROPS } from '../data/crops';
import { SellScreen } from './sell';
import { ShopScreen } from './shop';
import { TitleScreen } from './title';
import { WardrobeScreen } from './wardrobe';

const portraits = { draw: vi.fn() };
const input = (values: Partial<Omit<MenuInput, 'pressed'>> & { press?: string } = {}): MenuInput => ({
  dx: 0, dz: 0, held: new Set(), seconds: 0.016, ...values, pressed: new Set(values.press ? [values.press as never] : []),
});
const items = (n: number, off: number[] = []): MenuItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `i${i}`, icon: 'coin' as const, label: `Item ${i}`, enabled: !off.includes(i) }));
const buttons = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[role=button]')];
beforeEach(() => localStorage.clear());

test('a grid stops at its edges and visits switched-off items too', () => {
  const grid = new MenuGrid(items(5, [1]), 3);
  grid.move(-1, 0);
  expect(grid.selected).toBe(0);
  grid.move(1, 0);
  expect(grid.selected).toBe(1);
  grid.move(1, 0);
  grid.move(1, 0);
  expect(grid.selected).toBe(2);
  grid.move(0, 1);
  expect(grid.selected).toBe(4);
  grid.move(0, 1);
  expect(grid.selected).toBe(4);
});

test('the selection stays on the same item when the list changes', () => {
  const grid = new MenuGrid(items(4), 4);
  grid.select(2);
  grid.setItems(items(4).slice(1));
  expect(grid.current!.id).toBe('i2');
  grid.setItems(items(1));
  expect(grid.selected).toBe(0);
});

test('a held stick repeats after a pause, a tilted one does not wander', () => {
  const steps = new StickSteps();
  const read = (x: number, z = 0) =>
    steps.read({ x, z, pressed: new Set(), held: new Set(), device: 'pad0', connected: true } as SlotInput, 0.1).dx;
  expect(read(1)).toBe(1);
  expect([read(1), read(1), read(1)]).toEqual([0, 0, 0]);
  expect(read(1) + read(1)).toBe(1);
  expect(read(0)).toBe(0);
  expect(read(1)).toBe(1);
  expect(read(0.3)).toBe(0);
});

test('shop: seeds in season carry the picture of the season', () => {
  const world = createWorld(1);
  world.ideas = ['sunflower', 'strawberry', 'sprinkler'];
  const marked = () => {
    const shop = new ShopScreen(() => world, () => {}, 0);
    return [...shop.el.querySelectorAll<HTMLElement>('.item')].filter((item) => item.querySelector('.in-season')).map((item) => item.dataset.id);
  };
  expect(marked()).toEqual(['strawberry']);
  world.calendar = 5;
  expect(marked()).toEqual(['sunflower']);
});

test('the season and its days are shown below the clock', () => {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  const hud = new Hud(0, () => null, () => 'E');
  const seen = () => {
    hud.update(world, 0.016, null, false);
    const season = hud.el.querySelector<HTMLElement>('.season')!;
    return [season.getAttribute('aria-label'), season.querySelectorAll('.dot').length, season.querySelectorAll('.dot.past').length, season.querySelectorAll('.dot.now').length];
  };
  expect(seen()).toEqual([TEXT.spring, 5, 0, 1]);
  world.calendar = 13;
  expect(seen()).toEqual([TEXT.autumn, 5, 3, 1]);
});

test('news about a festival does not come after the festival', () => {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  const hud = new Hud(0, () => null, () => 'E');
  hud.showCard(['present'], 'newPiece');
  hud.showCard(['flag'], 'partyTomorrow');
  hud.showCard(['flag'], 'springParty');
  hud.forgetParties();
  const seen = new Set<string>();
  for (let i = 0; i < 40; i++) {
    hud.update(world, 0.5, null, false);
    for (const card of hud.el.querySelectorAll('.card .label')) seen.add(card.textContent!);
  }
  expect([...seen]).toEqual([TEXT.newPiece]);
});

test('the last dot of a season is a little flag', () => {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  const hud = new Hud(0, () => null, () => 'E');
  hud.update(world, 0.016, null, false);
  expect([...hud.el.querySelectorAll('.season .dot')].map((dot) => dot.classList.contains('party'))).toEqual([false, false, false, false, true]);
});

function partyMenu(calendar: number, change: (world: ReturnType<typeof createWorld>) => void = () => {}) {
  const world = createWorld(1);
  world.calendar = calendar;
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  change(world);
  const sent: Command[] = [];
  const screen = new PartyScreen(() => world, (c) => sent.push(c), 0);
  const ids = () => buttons(screen.el).map((b) => b.dataset.id);
  return { world, sent, screen, ids };
}

test('fireworks: a colour sends up a rocket, and the menu stays for the next one', () => {
  const { sent, screen, ids } = partyMenu(9);
  expect(ids()).toHaveLength(7);
  expect(screen.handle(input({ press: 'do' }))).toBe('stay');
  screen.handle(input({ dx: 1 }));
  screen.handle(input({ press: 'do' }));
  expect(sent).toEqual([{ type: 'rocket', slot: 0, color: 0 }, { type: 'rocket', slot: 0, color: 1 }]);
  expect(screen.handle(input({ press: 'hop' }))).toBe('close');
});

test('soup: a kind goes in once, so pressing on never empties the basket', () => {
  const { world, sent, screen, ids } = partyMenu(14, (w) => { mine(w).basket.carrot.normal = 3; mine(w).basket.wheat.normal = 1; mine(w).basket.pumpkin.golden = 1; });
  expect(ids()).toEqual(['carrot', 'wheat', 'eat', 'back']);
  screen.handle(input({ press: 'do' }));
  step(world, sent.splice(0));
  screen.refresh();
  expect(screen.el.querySelector('[data-id=carrot]')!.classList.contains('on')).toBe(true);
  screen.handle(input({ press: 'do' }));
  expect(sent).toEqual([]);
  expect(mine(world).basket.carrot.normal).toBe(2);
  mine(world).basket.wheat.normal = 0;
  screen.refresh();
  expect(ids()).toEqual(['carrot', 'wheat', 'eat', 'back']);
  screen.handle(input({ dx: 1 }));
  screen.handle(input({ press: 'do' }));
  screen.handle(input({ dx: 1 }));
  screen.handle(input({ press: 'do' }));
  expect(sent).toEqual([{ type: 'eatSoup', slot: 0 }]);
});

test('light tree: six ornaments, and the menu closes when the festival is over', () => {
  const { world, sent, screen, ids } = partyMenu(19);
  expect(ids()).toHaveLength(7);
  screen.handle(input({ press: 'do' }));
  expect(sent).toEqual([{ type: 'hang', slot: 0, kind: 0 }]);
  world.calendar++;
  screen.refresh();
  expect(screen.handle(input())).toBe('close');
});

test('shop: the bargain shows its half price and a star', () => {
  const world = createWorld(1);
  world.ideas = ['sunflower', 'strawberry'];
  mine(world).coins = 100;
  world.bargain.item = 'strawberry';
  const shop = new ShopScreen(() => world, (c) => void step(world, [c]), 0);
  const button = () => shop.el.querySelector('[data-id=strawberry]')!;
  expect(button().querySelector('.price')!.textContent).toBe(String(Math.ceil(CROPS.strawberry.seedPrice / 2)));
  expect(button().querySelector('.bargain')).not.toBeNull();
  expect(shop.el.querySelectorAll('.bargain')).toHaveLength(1);
  world.bargain.item = 'sunflower';
  shop.refresh();
  expect(button().querySelector('.price')!.textContent).toBe(String(CROPS.strawberry.seedPrice));
});

test('treat: choosing something eats one and closes; what is only golden is not offered', () => {
  const world = createWorld(1);
  mine(world).basket.bread.normal = 2;
  mine(world).basket.pizza.golden = 1;
  const sent: Command[] = [];
  const screen = new TreatScreen(() => world, (c) => sent.push(c), 0, () => 'Space');
  expect([...screen.el.querySelectorAll('.item')].map((e) => (e as HTMLElement).dataset.id)).toEqual(['bread', 'back']);
  screen.handle(input({ press: 'do' }));
  expect(sent).toEqual([{ type: 'treat', slot: 0, id: 'bread' }]);
  screen.refresh();
  expect(screen.handle(input())).toBe('close');
});

test('shop: buying, giving back and wobbling when too dear', () => {
  const world = createWorld(1);
  world.ideas = ['sunflower'];
  mine(world).coins = 5;
  const sent: Command[] = [];
  const shop = new ShopScreen(() => world, (c) => sent.push(c), 1);
  shop.handle(input({ press: 'do' }));
  expect(sent).toEqual([{ type: 'buy', slot: 1, item: 'sunflower' }]);
  mine(world).coins = 0;
  mine(world).seeds.sunflower = 1;
  shop.refresh();
  expect(shop.el.querySelector('[data-id=sunflower]')!.className).toContain('off');
  shop.handle(input({ press: 'do' }));
  expect(sent).toHaveLength(1);
  expect(shop.el.querySelector('.wobble')).not.toBeNull();
  shop.handle(input({ dx: 1 }));
  shop.handle(input({ press: 'do' }));
  shop.handle(input({ dx: -1 }));
  shop.handle(input({ press: 'do' }));
  expect(sent[1]).toEqual({ type: 'sellBack', slot: 1, item: 'sunflower' });
  expect(shop.handle(input({ press: 'hop' }))).toBe('close');
});

function selling() {
  const world = createWorld(1);
  mine(world).basket.carrot = { normal: 2, golden: 1 };
  mine(world).basket.strawberry = { normal: 5, golden: 0 };
  const sold: string[] = [];
  const screen = new SellScreen(() => world, (c) => {
    if (c.type !== 'sell') return;
    sold.push(c.crop);
    if (c.crop === 'all') sellBasket(mine(world));
    else sellOne(mine(world), c.crop);
  }, 0, () => 'Space');
  return { world, sold, screen };
}

/** Screens whose commands really happen. */
function store() {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  world.arrival = 'done';
  mine(world).coins = 320;
  const screen = new AnimalStoreScreen(() => world, (c) => step(world, [c]), 0, () => 'Space');
  return { world, screen };
}
function card() {
  const made = store();
  step(made.world, [{ type: 'buyAnimal', slot: 0, kind: 'chicken' }]);
  made.world.animals[0]!.follow = null;
  mine(made.world).basket.sunflower.normal = 2;
  mine(made.world).basket.tomato.golden = 1;
  const screen = new AnimalCard(() => made.world, (c) => step(made.world, [c]), 0, 1, () => 'Space');
  return { world: made.world, screen };
}
const choose = (screen: { el: HTMLElement; handle: (i: MenuInput) => 'stay' | 'close' }, id: string) => {
  buttons(screen.el).find((b) => b.dataset.id === id)!.click();
  return screen.handle(input());
};

test('animal store: buying an animal closes the menu, so the new friend can be seen', () => {
  const { world, screen } = store();
  expect(buttons(screen.el).map((b) => b.dataset.id)).toEqual(['chicken', 'bunny', 'capybara', 'fence', 'giveBack', 'back']);
  expect(choose(screen, 'capybara'), 'too expensive').toBe('stay');
  expect(world.animals).toHaveLength(0);
  expect(choose(screen, 'chicken')).toBe('close');
  expect([world.animals.length, mine(world).coins]).toEqual([1, 220]);
});

test('animal store: holding do keeps buying fences, and they can be given back', () => {
  const { world, screen } = store();
  screen.handle(input({ dz: 1 }));
  expect(chosen(screen)).toBe('fence');
  screen.handle(input({ press: 'do', held: new Set(['do'] as const) }));
  for (let i = 0; i < 20; i++) {
    screen.handle(input({ held: new Set(['do'] as const), seconds: 0.1 }));
    screen.refresh();
  }
  expect(mine(world).fencePieces).toBeGreaterThan(8);
  const pieces = mine(world).fencePieces;
  choose(screen, 'giveBack');
  expect(mine(world).fencePieces).toBe(pieces - 1);
});

test('animal card: feed what is in the basket, never the golden ones', () => {
  const { world, screen } = card();
  expect(buttons(screen.el).map((b) => b.dataset.id)).toEqual(['come', 'sunflower', 'name', 'giveBack', 'back']);
  expect(screen.el.textContent).toContain(world.animals[0]!.name);
  expect(choose(screen, 'sunflower')).toBe('close');
  expect([world.animals[0]!.fed, mine(world).basket.sunflower.normal]).toEqual([2, 1]);
});

test('animal card: when the other child feeds it or sells the food, the selection never slides to another button', () => {
  for (const happens of ['feed', 'sell'] as const) {
    const { world, screen } = card();
    mine(world).basket.carrot.normal = 1;
    screen.refresh();
    screen.handle(input({ dx: 1 }));
    screen.handle(input({ dx: 1 }));
    const selected = () => screen.el.querySelector<HTMLElement>('.selected')!.dataset.id;
    expect(selected()).toBe('sunflower');
    step(world, [happens === 'feed' ? { type: 'feed', slot: 0, animal: 1, crop: 'sunflower' } : { type: 'sell', slot: 0, crop: 'all' }]);
    screen.refresh();
    expect(selected()).toBe('sunflower');
    const { name } = world.animals[0]!;
    for (let i = 0; i < 4; i++) expect(screen.handle(input({ press: 'do' }))).toBe('stay');
    expect(world.animals).toMatchObject([{ name }]);
  }
});

test('animal card: another name, come along, and giving back asks twice', () => {
  const { world, screen } = card();
  const before = world.animals[0]!.name;
  expect(choose(screen, 'name')).toBe('stay');
  expect(world.animals[0]!.name).not.toBe(before);
  choose(screen, 'giveBack');
  expect(world.animals).toHaveLength(1);
  screen.handle(input({ dx: 1 }));
  choose(screen, 'giveBack');
  expect(world.animals, 'looking elsewhere forgets the first press').toHaveLength(1);
  expect(choose(screen, 'giveBack')).toBe('close');
  expect(world.animals).toHaveLength(0);
  const other = card();
  expect(choose(other.screen, 'come')).toBe('close');
  expect(other.world.animals[0]!.follow).toBe(0);
  other.world.animals = [];
  expect(other.screen.handle(input()), 'the animal is gone').toBe('close');
});

function friend() {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  mine(world).basket.carrot.normal = 3;
  mine(world).basket.sunflower.normal = 1;
  Object.assign(world.friends.gardener, { points: 17, wish: { item: 'carrot', count: 4 } });
  return { world, screen: new FriendCard(() => world, (c) => void step(world, [c]), 0, 'gardener', portraits, () => 'Space') };
}
function oven() {
  const world = createWorld(1);
  world.villagers.push({ ...world.villagers[0]!, id: 'baker' });
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  mine(world).basket.wheat.normal = 3;
  return { world, screen: new BakeryScreen(() => world, (c) => void step(world, [c]), 0, () => 'Space') };
}

test('friend card: hearts, a wish first, then gifts with a heart on the favourites', () => {
  const { world, screen } = friend();
  expect(screen.el.querySelectorAll('.hearts .icon:not(.dark)')).toHaveLength(2);
  expect(buttons(screen.el).map((b) => b.dataset.id)).toEqual(['wish', 'carrot', 'sunflower', 'back']);
  expect(screen.handle(input({ press: 'do' })), 'three of four carrots').toBe('stay');
  expect(screen.el.querySelector('[data-id=sunflower] .gives')).not.toBeNull();
  mine(world).basket.carrot.normal = 4;
  screen.refresh();
  expect(choose(screen, 'wish')).toBe('close');
  expect([world.friends.gardener.wish, mine(world).coins]).toEqual([null, 20]);
});

test('friend card: when the other child was first, nothing else slides under the selection', () => {
  const { world, screen } = friend();
  mine(world).basket.carrot.normal = 9;
  screen.refresh();
  step(world, [{ type: 'grantWish', slot: 0, villager: 'gardener' }, { type: 'giveGift', slot: 0, villager: 'gardener', item: 'sunflower' }]);
  screen.refresh();
  expect(buttons(screen.el).map((b) => b.dataset.id)).toEqual(['wish', 'carrot', 'sunflower', 'back']);
  expect(screen.handle(input({ press: 'do' }))).toBe('stay');
  expect(choose(screen, 'carrot'), 'one gift a day').toBe('stay');
  expect(mine(world).basket.carrot.normal).toBe(5);
});

test('friend card: a new wish in the morning never hides behind the old one', () => {
  const { world, screen } = friend();
  mine(world).basket.carrot.normal = 9;
  screen.refresh();
  world.friends.gardener.wish = { item: 'carrot', count: 2 };
  screen.refresh();
  expect(choose(screen, 'wish')).toBe('stay');
  expect(mine(world).basket.carrot.normal).toBe(9);
});

test('bakery: shows what each bake needs and what is in the oven', () => {
  const { world, screen } = oven();
  expect(buttons(screen.el)).toHaveLength(9);
  expect(screen.el.querySelectorAll('[data-id=carrotCake] .missing')).toHaveLength(2);
  expect(choose(screen, 'pizza')).toBe('stay');
  expect(world.oven).toHaveLength(0);
  expect(choose(screen, 'bread')).toBe('stay');
  expect(world.oven).toHaveLength(1);
  expect(screen.el.querySelectorAll('.oven .bar')).toHaveLength(1);
});

function museum() {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  world.villagers.push({ ...world.villagers[0]!, id: 'curator' });
  Object.assign(world, { found: ['goldfish', 'crab', 'conch'], given: ['crab'] });
  return { world, screen: new MuseumScreen(() => world, (c) => void step(world, [c]), 0, () => 'Space') };
}

test('museum: silhouettes for what is missing, and new finds can be given once', () => {
  const { world, screen } = museum();
  expect(buttons(screen.el), 'fish and shells, five pages and back').toHaveLength(18 + 5 + 1);
  expect(screen.el.querySelectorAll('.icon.dark')).toHaveLength(15);
  expect(chosen(screen), 'starts at something to give').toBe('goldfish');
  expect(choose(screen, 'squid')).toBe('stay');
  expect(world.given).toEqual(['crab']);
  expect(choose(screen, 'goldfish')).toBe('stay');
  expect(world.given).toEqual(['crab', 'goldfish']);
  expect(screen.el.querySelector('[data-id=goldfish]')!.classList.contains('on')).toBe(true);
  expect(screen.el.querySelector('.detail')!.textContent).toContain('2/4');
  expect(choose(screen, 'back')).toBe('close');
});

test('museum: insects have a page of their own, and the album opens where something can be given', () => {
  const { world, screen } = museum();
  expect(choose(screen, 'page1')).toBe('stay');
  expect(buttons(screen.el)).toHaveLength(12 + 5 + 1);
  expect(screen.el.querySelectorAll('.icon.dark')).toHaveLength(12);
  expect(chosen(screen), 'the selection stays on the page button').toBe('page1');
  expect(choose(screen, 'page0')).toBe('stay');
  expect(screen.el.querySelector('[data-id=crab]')).not.toBeNull();
  Object.assign(world, { found: ['crab', 'moth'], given: ['crab'] });
  const again = new MuseumScreen(() => world, (c) => void step(world, [c]), 0);
  expect(chosen(again)).toBe('moth');
  expect(FIND_IDS).toHaveLength(56);
});

test('museum: gems and fossils have the third page, and the page keys go round both ways', () => {
  const { screen } = museum();
  expect(choose(screen, 'page2')).toBe('stay');
  expect(buttons(screen.el)).toHaveLength(10 + 5 + 1);
  screen.handle(input({ press: 'next' }));
  expect(screen.el.querySelector('[data-id=starFlake]')).not.toBeNull();
  expect(buttons(screen.el)).toHaveLength(8 + 5 + 1);
  screen.handle(input({ press: 'next' }));
  expect(screen.el.querySelector('[data-id=pearl]')).not.toBeNull();
  expect(buttons(screen.el)).toHaveLength(8 + 5 + 1);
  screen.handle(input({ press: 'next' }));
  expect(screen.el.querySelector('[data-id=crab]')).not.toBeNull();
  for (let i = 0; i < 3; i++) screen.handle(input({ press: 'prev' }));
  expect(screen.el.querySelector('[data-id=ruby]')).not.toBeNull();
});

function workshop() {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  world.villagers.push({ ...world.villagers[0]!, id: 'smith' });
  mine(world).basket.wood.normal = 20;
  mine(world).basket.stone.normal = 4;
  mine(world).coins = 500;
  return { world, screen: new WorkshopScreen(() => world, (c) => void step(world, [c]), 0, () => 'Space') };
}

test('workshop: shows what everything needs, and closes with the new thing in hand', () => {
  const { world, screen } = workshop();
  expect(buttons(screen.el)).toHaveLength(9 + 1);
  expect(screen.el.querySelectorAll('[data-id=bigSprinkler] .need')).toHaveLength(4);
  expect(screen.el.querySelectorAll('[data-id=bigSprinkler] .missing'), 'stone and a gem').toHaveLength(2);
  expect(choose(screen, 'bigSprinkler')).toBe('stay');
  expect(mine(world).bigSprinklers).toBe(0);
  expect(choose(screen, 'feeder')).toBe('close');
  expect(world.players[0]).toMatchObject({ held: 'decoBox', deco: 'feeder' });
});

test('workshop: a helper that the village has is ticked, and not made twice', () => {
  const { world } = workshop();
  mine(world).decoBox.feeder = 1;
  const screen = new WorkshopScreen(() => world, (c) => void step(world, [c]), 0);
  expect(screen.el.querySelector('[data-id=feeder]')!.classList.contains('on')).toBe(true);
  expect(choose(screen, 'feeder')).toBe('stay');
  expect(mine(world).decoBox.feeder).toBe(1);
});

test('crate: opens for wood alone, and selling everything leaves the wood', () => {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  mine(world).basket.wood.normal = 2;
  const screen = new SellScreen(() => world, (c) => void step(world, [c]), 0);
  expect(screen.el.querySelector('[data-id=all]')!.classList.contains('off')).toBe(true);
  expect(choose(screen, 'all')).toBe('stay');
  expect(mine(world).basket.wood.normal).toBe(2);
  expect(choose(screen, 'wood')).toBe('stay');
  expect([mine(world).basket.wood.normal, mine(world).coins]).toEqual([1, 12]);
});

function flowerShop() {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  world.villagers.push({ ...world.villagers[0]!, id: 'florist' });
  mine(world).coins = 15;
  Object.assign(mine(world).picked, { redFlower: 2, orangeFlower: 1 });
  return { world, screen: new FlowerShopScreen(() => world, (c) => void step(world, [c]), 0, () => 'Space') };
}

test('flower shop: seeds, bouquets and picked flowers, with unknown colours in the dark', () => {
  const { world, screen } = flowerShop();
  expect(screen.el.querySelectorAll('.icon.dark')).toHaveLength(3);
  expect(choose(screen, 'seed-redFlower')).toBe('stay');
  expect([mine(world).coins, mine(world).flowerSeeds.redFlower]).toEqual([5, 1]);
  choose(screen, 'seed-blueFlower');
  expect(mine(world).flowerSeeds.blueFlower, 'too dear').toBe(0);
  choose(screen, 'fineBouquet');
  expect(mine(world).basket.fineBouquet.normal, 'needs three colours').toBe(0);
  choose(screen, 'bouquet');
  expect([mine(world).basket.bouquet.normal, mine(world).picked.redFlower, mine(world).picked.orangeFlower]).toEqual([1, 0, 0]);
  mine(world).picked.greenFlower = 2;
  screen.refresh();
  choose(screen, 'greenFlower');
  expect([mine(world).coins, mine(world).picked.greenFlower]).toEqual([13, 1]);
  choose(screen, 'sellAll');
  expect([mine(world).coins, mine(world).picked.greenFlower]).toEqual([21, 0]);
  choose(screen, 'giveBack');
  choose(screen, 'seed-redFlower');
  expect([mine(world).coins, mine(world).flowerSeeds.redFlower]).toEqual([31, 0]);
  expect(choose(screen, 'back')).toBe('close');
});

test('flower shop: a mixed colour shows what makes it', () => {
  const { screen } = flowerShop();
  choose(screen, 'purpleFlower');
  expect(screen.el.querySelectorAll('.detail .icon')).toHaveLength(2);
  choose(screen, 'rainbowFlower');
  expect(screen.el.querySelectorAll('.detail .icon')).toHaveLength(3);
});

function school(level = 0) {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  world.villagers.push({ ...world.villagers[0]!, id: 'teacher' });
  const progress = () => ({ level, good: 0, hard: 0 });
  world.school.pupils.a = { counting: progress(), pairs: progress(), next: progress(), tune: progress() };
  const sounds: string[] = [];
  const screen = new SchoolScreen(() => world, (c) => void step(world, [c]), 0, () => 'Space', (name) => sounds.push(name), { rng: 5 });
  const wait = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.05) screen.refresh(0.05);
  };
  return { world, screen, sounds, wait };
}
const ids = (screen: { el: HTMLElement }) => buttons(screen.el).map((b) => b.dataset.id);

test('school: four games; leaving one early goes back to the list without a star', () => {
  const { world, screen } = school();
  expect(ids(screen)).toEqual(['counting', 'pairs', 'next', 'tune', 'back']);
  for (const game of ['counting', 'pairs', 'next', 'tune']) {
    expect(choose(screen, game)).toBe('stay');
    expect(ids(screen)).not.toContain('counting');
    expect(choose(screen, 'back')).toBe('stay');
    choose(screen, game);
    expect(screen.handle(input({ press: 'hop' }))).toBe('stay');
  }
  expect(world.school.stars).toBe(0);
  expect(screen.handle(input({ press: 'hop' }))).toBe('close');
});

test('counting: wrong answers only wiggle, after two the right one glows, and the end gives a star', () => {
  const { world, screen, wait } = school();
  choose(screen, 'counting');
  for (let question = 0; question < 4; question++) {
    const count = screen.el.querySelectorAll('.show .icon').length;
    const answers = buttons(screen.el).filter((b) => b.dataset.id !== 'back');
    const right = answers.find((b) => b.querySelector('.digit')!.textContent === String(count))!.dataset.id!;
    if (question === 0) {
      const wrong = answers.map((b) => b.dataset.id!).filter((id) => id !== right);
      choose(screen, wrong[0]!);
      expect(screen.el.querySelector('.glow')).toBeNull();
      choose(screen, wrong[1]!);
      expect(screen.el.querySelector<HTMLElement>('.glow')!.dataset.id).toBe(right);
    }
    choose(screen, right);
    choose(screen, right);
    wait(1.2);
  }
  expect(world.school.stars).toBe(1);
  expect(world.school.pupils.a!.counting).toEqual({ level: 0, good: 0, hard: 0 });
  expect(chosen(screen), 'ready for another go').toBe('counting');
});

test('what comes next: a row, a gap and answers', () => {
  const { world, screen, wait } = school(3);
  choose(screen, 'next');
  expect(screen.el.querySelectorAll('.show .icon').length).toBeGreaterThan(4);
  expect(screen.el.querySelectorAll('.show .gap')).toHaveLength(1);
  for (let question = 0; question < 4; question++) {
    for (const id of ['o0', 'o1', 'o2', 'o3']) choose(screen, id);
    wait(1.2);
  }
  expect(world.school.stars).toBe(1);
});

test('pairs: two alike stay open, others turn back, and a partner glows after two misses', () => {
  const { world, screen, wait } = school(1);
  choose(screen, 'pairs');
  const cards = ids(screen).filter((id) => id !== 'back') as string[];
  const label = (id: string) => screen.el.querySelector(`[data-id=${id}]`)!.getAttribute('aria-label')!;
  expect(cards.map(label)).toEqual(Array(6).fill('?'));
  const known = new Map<string, string>();
  const turn = (id: string) => {
    choose(screen, id);
    known.set(id, label(id));
  };
  for (const id of cards) {
    turn(id);
    if (known.size % 2 === 0) wait(1.6);
  }
  const partner = (id: string) => cards.find((other) => other !== id && known.get(other) === known.get(id))!;
  for (const id of cards) {
    if (ids(screen).includes('counting')) break;
    if (label(id) !== '?') continue;
    choose(screen, id);
    choose(screen, partner(id));
    wait(1.6);
  }
  expect(world.school.stars).toBe(1);
});

test('school: a corner of the classroom opens its own game, and closes when that is over', () => {
  const { world } = school();
  const screen = new SchoolScreen(() => world, (c) => void step(world, [c]), 0, () => 'Space', () => {}, { rng: 5 }, 'pairs');
  expect(screen.el.querySelector('.lesson')).not.toBeNull();
  expect(screen.handle(input({ press: 'hop' }))).toBe('close');
  expect(world.school.stars).toBe(0);
});

test('school: the star shows at once, also when the village hears of it a moment later', () => {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  world.villagers.push({ ...world.villagers[0]!, id: 'teacher' });
  const screen = new SchoolScreen(() => world, () => {}, 0);
  world.school.stars = 1;
  screen.refresh(0.05);
  expect(screen.el.querySelector('.detail')!.textContent).toBe('1/5');
});

test('school: leaving after the last right answer still gives the star, once', () => {
  for (const leave of ['back', 'dispose'] as const) {
    const { world, screen, wait } = school();
    choose(screen, 'next');
    for (let question = 0; question < 4; question++) {
      if (question > 0) wait(1.2);
      for (const id of ['o0', 'o1']) choose(screen, id);
    }
    if (leave === 'back') choose(screen, 'back');
    screen.dispose();
    wait(1.2);
    expect(world.school.stars).toBe(1);
  }
});

function tune(notes: number[]) {
  const heard: string[] = [];
  const game = new TuneGame([notes], (name) => heard.push(name), items(1)[0]!);
  const until = (count: number) => {
    for (let i = 0; i < 200 && heard.length < count; i++) game.tick(0.05);
  };
  return { game, heard, until, wait: () => { for (let i = 0; i < 200; i++) game.tick(0.05); } };
}

test('tune: a quick child may start right after the last bell', () => {
  const { game, until, wait } = tune([0, 1]);
  until(2);
  game.choose('b0');
  game.choose('b1');
  wait();
  expect([game.done, game.mistakes]).toEqual([true, 0]);
});

test('tune: once a bell glows, a wrong one no longer starts it all over', () => {
  const { game, wait } = tune([0, 1, 2]);
  wait();
  for (let i = 0; i < 2; i++) {
    game.choose('b3');
    wait();
  }
  for (const bell of ['b0', 'b3', 'b1', 'b3', 'b3', 'b2']) game.choose(bell);
  wait();
  expect(game.done).toBe(true);
});

test('pairs: after two misses in a row the partner of an open card glows', () => {
  const game = new PairsGame(['egg', 'carrot', 'egg', 'carrot'], () => {}, items(1)[0]!);
  const glowing = () => game.el.querySelector<HTMLElement>('.glow')?.dataset.id;
  game.choose('c0');
  game.choose('c1');
  game.tick(2);
  game.choose('c0');
  expect(glowing()).toBeUndefined();
  game.choose('c3');
  game.tick(2);
  game.choose('c1');
  expect(glowing()).toBe('c3');
  game.choose('c3');
  expect([glowing(), game.mistakes]).toEqual([undefined, 0]);
});

test('tune: listen, then ring the same bells; a mistake only plays it again', () => {
  const { world, screen, sounds, wait } = school(0);
  choose(screen, 'tune');
  for (let round = 0; round < 3; round++) {
    sounds.length = 0;
    wait(4);
    const heard = sounds.filter((s) => s.startsWith('bell')).map((s) => s.slice(4));
    expect(heard).toHaveLength(2);
    if (round === 0) {
      const wrong = heard[0] === '0' ? '1' : '0';
      choose(screen, `b${wrong}`);
      sounds.length = 0;
      wait(4);
      expect(sounds.filter((s) => s.startsWith('bell')).map((s) => s.slice(4))).toEqual(heard);
      choose(screen, `b${wrong}`);
      wait(4);
      expect(screen.el.querySelector<HTMLElement>('.glow')!.dataset.id).toBe(`b${heard[0]}`);
    }
    for (const bell of heard) choose(screen, `b${bell}`);
    wait(1);
  }
  expect(world.school.stars).toBe(1);
});

test('a very full basket still fits: more columns for selling and giving', () => {
  const { world, screen } = friend();
  for (const id of PRODUCT_IDS) mine(world).basket[id].normal = 1;
  screen.refresh();
  const sell = new SellScreen(() => world, () => {}, 0);
  for (const { el } of [screen, sell]) expect(el.classList.contains('crowded')).toBe(true);
});

function catalog(room = 0) {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  mine(world).coins = 100;
  return { world, screen: new CatalogScreen(() => world, (c) => void step(world, [c]), 0, room, () => 'Space') };
}

test('catalogue: four pages; back returns to the first page before it closes', () => {
  const { world, screen } = catalog();
  expect(buttons(screen.el).map((b) => b.dataset.id)).toEqual(['furniture', 'fun', 'wall', 'floor', 'back']);
  expect(choose(screen, 'furniture')).toBe('stay');
  expect(buttons(screen.el).length).toBeLessThan(13);
  choose(screen, 'sofa');
  expect([mine(world).decoBox.sofa, mine(world).coins]).toEqual([1, 20]);
  choose(screen, 'giveBack');
  choose(screen, 'sofa');
  expect([mine(world).decoBox.sofa, mine(world).coins]).toEqual([0, 100]);
  expect(screen.handle(input({ press: 'hop' }))).toBe('stay');
  choose(screen, 'fun');
  expect(choose(screen, 'back')).toBe('stay');
  expect(screen.handle(input({ press: 'hop' }))).toBe('close');
});

test('catalogue: wallpaper goes on the wall of this room, and owned ones have no price', () => {
  const { world, screen } = catalog();
  choose(screen, 'wall');
  expect(buttons(screen.el)).toHaveLength(9);
  choose(screen, 'wall2');
  expect(world.home.rooms[0]!.wall).toBe(2);
  expect(screen.el.querySelector('[data-id=wall2]')!.classList.contains('on')).toBe(true);
  expect(screen.el.querySelector('[data-id=wall2] .price')).toBeNull();
  choose(screen, 'back');
  choose(screen, 'floor');
  choose(screen, 'floor5');
  choose(screen, 'floor3');
  expect([world.home.rooms[0]!.floor, mine(world).coins]).toEqual([5, 10]);
});

test('decoration box: a very full box gets pages for the garden, for special pieces and for the house', () => {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  for (const kind in mine(world).decoBox) mine(world).decoBox[kind as 'bench'] = 1;
  const box = new DecoBoxScreen(() => world, () => {}, 0, () => 'Space');
  const ids = () => buttons(box.el).map((b) => b.dataset.id);
  expect([ids().includes('bench'), ids().includes('sofa')]).toEqual([true, false]);
  expect(ids().length, 'four rows of six').toBeLessThanOrEqual(24);
  choose(box, 'page');
  expect([ids().includes('bench'), ids().includes('well'), ids().includes('sofa')]).toEqual([false, true, false]);
  expect(ids().length).toBeLessThanOrEqual(24);
  choose(box, 'page');
  expect([ids().includes('well'), ids().includes('sofa')]).toEqual([false, true]);
  choose(box, 'page');
  expect(ids()).toContain('bench');
  world.players[0]!.x = 100;
  expect(buttons(new DecoBoxScreen(() => world, () => {}, 0).el).some((b) => b.dataset.id === 'sofa'), 'at home').toBe(true);
});

test('animal card: best friends of the animal store can paint', () => {
  const { world, screen } = card();
  expect(buttons(screen.el).some((b) => b.dataset.id === 'color')).toBe(false);
  world.villagers.push({ ...world.villagers[0]!, id: 'newcomer' });
  world.friends.newcomer.points = 40;
  screen.refresh();
  const { color } = world.animals[0]!;
  expect(choose(screen, 'color')).toBe('close');
  expect(world.animals[0]!.color).toBe((color + 1) % 4);
});

function decorating() {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  mine(world).coins = 100;
  mine(world).decoBox.bench = 1;
  mine(world).decoBox.gnome = 1;
  world.cosy = ['bush', 'lantern'];
  world.decorations = [{ id: 1, kind: 'bush', gx: -2, gz: 20, turn: 0, color: 0 }];
  const send = (c: Command) => void step(world, [c]);
  return {
    world,
    cart: new DecoCartScreen(() => world, send, 0, () => 'Space'),
    box: new DecoBoxScreen(() => world, send, 0, () => 'Space'),
    card: new DecoCard(() => world, send, 0, 1, () => 'Space'),
  };
}

test('decoration cart: sixteen pieces to buy, and give back for the same price', () => {
  const { world, cart } = decorating();
  const ids = buttons(cart.el).map((b) => b.dataset.id);
  expect(ids).toHaveLength(18);
  expect(ids).not.toContain('gnome');
  expect(choose(cart, 'lantern')).toBe('stay');
  expect([mine(world).coins, mine(world).decoBox.lantern]).toEqual([80, 1]);
  choose(cart, 'fountain');
  expect(mine(world).coins, 'too expensive').toBe(80);
  choose(cart, 'giveBack');
  choose(cart, 'lantern');
  expect([mine(world).coins, mine(world).decoBox.lantern]).toEqual([100, 0]);
});

test('decoration box: shows what is in it and the hearts, and puts the choice in the hand', () => {
  const { world, box } = decorating();
  expect(buttons(box.el).map((b) => b.dataset.id)).toEqual(['bench', 'gnome', 'back']);
  expect(box.el.querySelector('.cosy')!.textContent).toContain('2/3');
  expect(choose(box, 'gnome')).toBe('close');
  expect(world.players[0]).toMatchObject({ held: 'decoBox', deco: 'gnome' });
});

test('an empty decoration box points to the cart', () => {
  const world = createWorld(1);
  const box = new DecoBoxScreen(() => world, () => {}, 0);
  expect(box.el.querySelector('.empty')).not.toBeNull();
  expect(box.handle(input({ press: 'do' }))).toBe('close');
});

test('decoration card: colours can be tried, taking it closes the card', () => {
  const { world, card: piece } = decorating();
  expect(buttons(piece.el)).toHaveLength(8);
  expect(choose(piece, 'color4')).toBe('stay');
  expect(world.decorations[0]!.color).toBe(4);
  expect(choose(piece, 'take')).toBe('close');
  expect([world.decorations.length, mine(world).decoBox.bush]).toEqual([0, 1]);
  expect(decorating().card.handle(input({ press: 'hop' }))).toBe('close');
});

test('selling: everything comes first, so two presses still sell it all', () => {
  const { sold, screen } = selling();
  expect(buttons(screen.el).map((b) => b.dataset.id)).toEqual(['all', 'carrot', 'strawberry', 'back']);
  expect(screen.el.querySelector('[data-id=all]')!.textContent).toContain('150');
  screen.handle(input({ press: 'do' }));
  expect(sold).toEqual(['all']);
  screen.refresh();
  expect(screen.handle(input()), 'nothing left to sell').toBe('close');
});

test('selling: one at a time, quickly while Do is held, and never on into the next crop', () => {
  const { world, sold, screen } = selling();
  screen.handle(input({ dx: 1 }));
  screen.handle(input({ press: 'do', held: new Set(['do'] as const) }));
  screen.refresh();
  expect(sold).toEqual(['carrot']);
  for (let i = 0; i < 100; i++) {
    screen.handle(input({ held: new Set(['do'] as const), seconds: 0.05 }));
    screen.refresh();
  }
  expect(sold).toEqual(['carrot', 'carrot', 'carrot']);
  expect(mine(world).basket.strawberry.normal).toBe(5);
  expect(chosen(screen)).toBe('carrot');
  screen.handle(input({ press: 'do' }));
  expect(sold).toHaveLength(3);
  expect(screen.el.querySelector('.wobble')).not.toBeNull();
  expect(screen.handle(input({ press: 'hop' }))).toBe('close');
});

test('idea tree: says that what counts is picking, so selling is fine', () => {
  const world = createWorld(1);
  const tree = new IdeaTreeScreen(() => world, () => {}, 0);
  expect(tree.el.querySelector('.detail')!.textContent).toContain(TEXT.pickedSoFar);
  tree.handle(input({ dx: 1 }));
  tree.refresh();
  expect(tree.el.querySelector('.detail')!.textContent).not.toContain(TEXT.pickedSoFar);
});

test('an empty shop shows a hint to the Idea Tree instead of nothing', () => {
  const shop = new ShopScreen(() => createWorld(1), () => {}, 0);
  expect(shop.el.querySelector('.empty svg')).not.toBeNull();
  shop.handle(input({ press: 'do' }));
});

test('idea tree: shows what is near with its state, hides the rest, and buys full ideas', () => {
  const world = createWorld(1);
  world.deeds.harvest = 3;
  const sent: Command[] = [];
  const tree = new IdeaTreeScreen(() => world, (c) => sent.push(c), 0);
  const states = Object.fromEntries(buttons(tree.el).map((b) => [b.dataset.id, b.dataset.status]));
  expect(states).toEqual({
    sunflower: 'full', bigCan: 'filling', strawberry: 'silhouette', bigField: 'silhouette', seedBag: 'silhouette', sprinkler: 'silhouette',
  });
  tree.handle(input({ press: 'do' }));
  expect(sent).toEqual([{ type: 'payIdea', slot: 0, id: 'sunflower' }]);
  tree.handle(input({ dx: 1 }));
  tree.handle(input({ press: 'do' }));
  expect(sent).toHaveLength(1);
});

test('idea tree: every idea can be reached with the stick', () => {
  const world = createWorld(1);
  world.ideas = ['sunflower', 'bigCan', 'strawberry', 'bigField', 'seedBag', 'leftRoom', 'bakery', 'forestPath', 'mountainPath', 'crystalHall', 'beachPath', 'museum'];
  const tree = new IdeaTreeScreen(() => world, () => {}, 0);
  const seen = new Set<string>();
  // A child who wanders around long enough finds everything.
  for (let i = 0, dice = 7; i < 400; i++) {
    dice = (dice * 1103 + 12345) % 65536;
    const [dx, dz] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)[Math.floor(dice / 16384)]!;
    tree.handle(input({ dx, dz }));
    seen.add(chosen(tree)!);
  }
  expect([...seen].sort()).toEqual([...IDEAS.map((i) => i.id), 'back'].sort());
});

function wardrobe(look: Avatar) {
  const result: { value?: Avatar | null } = {};
  const screen = new WardrobeScreen(look, [], portraits, (value) => (result.value = value), () => 0.99);
  const goTo = (id: string) => {
    for (let i = 0; i < 12; i++) screen.handle(input({ dx: -1 }));
    for (let i = 0; i < 12 && screen.el.querySelector<HTMLElement>('.selected')!.dataset.id !== id; i++) screen.handle(input({ dx: 1 }));
    expect(screen.el.querySelector<HTMLElement>('.selected')!.dataset.id).toBe(id);
  };
  return { screen, result, goTo };
}

test('wardrobe: up and down change the option, shoulder buttons the colour', () => {
  const { screen, result, goTo } = wardrobe(testAvatar('a'));
  goTo('hair');
  screen.handle(input({ dz: 1 }));
  screen.handle(input({ dz: 1 }));
  screen.handle(input({ dz: -1 }));
  screen.handle(input({ press: 'next' }));
  goTo('hat');
  screen.handle(input({ press: 'do' }));
  goTo('shoes');
  screen.handle(input({ press: 'prev' }));
  goTo('done');
  expect(screen.handle(input({ press: 'do' }))).toBe('close');
  expect(result.value).toEqual({ ...testAvatar('a'), hair: 1, hairColor: 1, hat: 0, shoesColor: 11 });
});

test('wardrobe: do goes to the next colour, or the next kind for parts without colours', () => {
  const { screen, result, goTo } = wardrobe(testAvatar('a'));
  goTo('top');
  screen.handle(input({ press: 'do' }));
  goTo('hat');
  screen.handle(input({ press: 'do' }));
  goTo('done');
  screen.handle(input({ press: 'do' }));
  const before = testAvatar('a');
  expect(result.value).toEqual({ ...before, topColor: before.topColor + 1, hat: 0 });
});

test('wardrobe: the colours show the keys that change them, and can be clicked', () => {
  const screen = new WardrobeScreen(testAvatar('a'), [], portraits, () => {}, () => 0, (action) => (action === 'prev' ? ',' : '.'));
  const row = screen.el.querySelector('.swatches')!;
  const chosen = () => [...row.querySelectorAll('.swatch')].findIndex((s) => s.classList.contains('chosen'));
  expect([...row.querySelectorAll('.cap')].map((cap) => cap.textContent)).toEqual([',', '.']);
  const start = chosen();
  row.querySelectorAll<HTMLElement>('.cap')[1]!.click();
  expect(chosen()).toBe(start + 1);
  screen.handle(input({ dx: -1 }));
  screen.handle(input({ dx: -1 }));
  expect(row.children, 'a face has no colours').toHaveLength(0);
});

test('wardrobe: going back keeps the old look', () => {
  const look = testAvatar('a');
  const { screen, result, goTo } = wardrobe(look);
  goTo('top');
  screen.handle(input({ dz: 1 }));
  expect(screen.handle(input({ press: 'hop' }))).toBe('close');
  expect(result.value).toBeNull();
  expect(look).toEqual(testAvatar('a'));
});

test('wardrobe: the dice changes the look but not who it is', () => {
  const { screen, result, goTo } = wardrobe({ ...testAvatar('a'), name: 'Bo' });
  goTo('dice');
  screen.handle(input({ press: 'do' }));
  goTo('done');
  screen.handle(input({ press: 'do' }));
  expect(result.value).toMatchObject({ id: 'a', name: 'Bo', hair: 5 });
});

test('characters: someone already playing cannot be chosen, and a full village offers no new one', () => {
  const picked: unknown[] = [];
  const all = ['a', 'b', 'c', 'd'].map(testAvatar);
  const screen = new CharacterScreen(all, new Set(['a']), portraits, (p) => picked.push(p));
  expect(buttons(screen.el).map((b) => b.dataset.id)).toEqual(['b', 'c', 'd', 'back']);
  screen.handle(input({ press: 'do' }));
  expect(picked).toEqual([all[1]]);
  const roomy = new CharacterScreen(all.slice(0, 2), new Set(['a']), portraits, (p) => picked.push(p));
  expect(buttons(roomy.el).map((b) => b.dataset.id)).toEqual(['b', 'new', 'back']);
});

test('title: empty, saved and damaged villages', () => {
  const picked: unknown[] = [];
  const title = new TitleScreen([{ slot: 1, picture: 'data:image/jpeg;base64,x', savedAt: 1, state: 'ok' }, { slot: 2, picture: '', savedAt: 0, state: 'damaged' }], (p) => picked.push(p));
  expect(title.el.querySelector<HTMLElement>('.selected')!.dataset.id, 'the saved village comes first').toBe('1');
  title.handle(input({ press: 'do' }));
  title.handle(input({ dx: 1 }));
  title.handle(input({ press: 'do' }));
  expect(picked).toEqual([1]);
  expect(title.el.querySelector('.wobble')).not.toBeNull();
});

test('title: the parents page needs three seconds of holding', () => {
  const picked: unknown[] = [];
  const title = new TitleScreen([], (p) => picked.push(p));
  title.handle(input({ dz: 1 }));
  title.handle(input({ press: 'do' }));
  const hold = (seconds: number) => title.handle(input({ held: new Set(['do'] as const), seconds }));
  for (let i = 0; i < 28; i++) hold(0.1);
  title.handle(input());
  for (let i = 0; i < 5; i++) hold(0.1);
  expect(picked).toEqual([]);
  for (let i = 0; i < 26; i++) hold(0.1);
  expect(picked).toEqual(['parents']);
});

test('pause: volume steps are remembered', () => {
  const settings = new Settings();
  const picked: unknown[] = [];
  const pause = new PauseScreen(settings, (p) => picked.push(p));
  const music = settings.music;
  while (pause.el.querySelector<HTMLElement>('.selected')!.dataset.id !== 'music') pause.handle(input({ dx: 1 }));
  pause.handle(input({ press: 'do' }));
  expect(settings.music).not.toBe(music);
  expect(new Settings().music).toBe(settings.music);
});

const chosen = (screen: { el: HTMLElement }) => screen.el.querySelector<HTMLElement>('.selected')!.dataset.id;

test('shop, idea tree and characters show a way back with its key, for stick and mouse', () => {
  const world = createWorld(1);
  const picked: unknown[] = [];
  const make = [
    () => new ShopScreen(() => world, () => {}, 1, () => 'Right Shift'),
    () => new IdeaTreeScreen(() => world, () => {}, 1, () => 'Right Shift'),
  ];
  for (const create of make) {
    const byStick = create();
    const back = byStick.el.querySelector<HTMLElement>('[data-id=back]')!;
    expect(back.textContent).toContain('Right Shift');
    for (const move of [{ dx: 1 }, { dx: 1 }, { dx: 1 }, { dz: -1 }, { dz: -1 }] as const) if (chosen(byStick) !== 'back') byStick.handle(input(move));
    expect(chosen(byStick)).toBe('back');
    expect(byStick.handle(input({ press: 'do' }))).toBe('close');
    const byMouse = create();
    byMouse.el.querySelector<HTMLElement>('[data-id=back]')!.click();
    expect(byMouse.handle(input())).toBe('close');
  }
  const who = new CharacterScreen([], new Set(), portraits, (p) => picked.push(p), () => 'B');
  who.el.querySelector<HTMLElement>('[data-id=back]')!.click();
  expect(picked).toEqual(['back']);
});

test('wardrobe: a mouse click on ready also closes it', () => {
  const { screen, result } = wardrobe(testAvatar('a'));
  screen.el.querySelector<HTMLElement>('[data-id=done]')!.click();
  expect(result.value).toEqual(testAvatar('a'));
  expect(screen.handle(input())).toBe('close');
});

function controls() {
  const settings = new Settings();
  const state: { listen: ((code: string) => void) | null; closed: number } = { listen: null, closed: 0 };
  const screen = new ControlsScreen(settings, (listener) => (state.listen = listener), () => state.closed++);
  const cap = (id: string) => screen.el.querySelector<HTMLElement>(`[data-id="${id}"]`)!;
  return { settings, state, screen, cap };
}

test('controls: an overview of all keys and controller buttons', () => {
  const { screen, cap } = controls();
  expect(cap('keysA:do').textContent).toContain('E');
  expect(cap('keysB:hop').textContent).toContain('Right Shift');
  expect(buttons(screen.el)).toHaveLength(2 * 9 + 2);
  expect(screen.el.querySelector('.pad-buttons')!.textContent).toContain('LB');
});

test('controls: choose a key, press the new one, and it is remembered', () => {
  const { settings, state, screen, cap } = controls();
  cap('keysB:hop').click();
  expect(cap('keysB:hop').className).toContain('waiting');
  state.listen!('F5');
  expect(cap('keysB:hop').className, 'not a usable key').toContain('waiting');
  state.listen!('Backspace');
  expect(state.listen).toBeNull();
  expect(cap('keysB:hop').textContent).toContain('Backspace');
  expect(new Settings().keys.keysB.hop).toBe('Backspace');
  screen.el.querySelector<HTMLElement>('[data-id=reset]')!.click();
  expect(settings.keys.keysB.hop).toBe('ShiftRight');
  expect(new Settings().keys.keysB.hop).toBe('ShiftRight');
});

test('controls: Esc or the back button stops choosing without a change, then leaves', () => {
  const { settings, state, screen, cap } = controls();
  cap('keysA:do').click();
  state.listen!('Escape');
  expect(state.listen).toBeNull();
  expect(settings.keys.keysA.do).toBe('KeyE');
  cap('keysA:do').click();
  expect(screen.handle(input({ press: 'hop' }))).toBe('stay');
  expect(state.listen).toBeNull();
  cap('keysA:pause').click();
  state.listen!('Escape');
  expect(settings.keys.keysA.pause).toBe('Escape');
  expect(screen.handle(input({ press: 'hop' }))).toBe('close');
  expect(state.closed).toBe(1);
});

test('controls: every key can be reached with the stick', () => {
  const { screen } = controls();
  const seen = new Set<string>();
  for (let i = 0; i < 12; i++) screen.handle(input({ dz: -1 }));
  for (let row = 0; row < 12; row++) {
    for (const dx of [-1, 1] as const) {
      screen.handle(input({ dx }));
      seen.add(chosen(screen)!);
    }
    screen.handle(input({ dz: 1 }));
    seen.add(chosen(screen)!);
  }
  expect(seen.size).toBe(20);
});

test('settings survive a browser that refuses storage', () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } });
  const settings = new Settings();
  settings.set('music', 0);
  expect(settings.music).toBe(0);
  vi.unstubAllGlobals();
});

test('every picture button also has words', () => {
  const world = createWorld(1);
  world.ideas = ['sunflower', 'strawberry', 'tomato', 'pumpkin', 'watermelon', 'sprinkler'];
  const screens = [
    new ShopScreen(() => world, () => {}, 0),
    selling().screen,
    store().screen,
    card().screen,
    friend().screen,
    oven().screen,
    catalog().screen,
    ...Object.values(decorating()).filter((made): made is DecoCard | DecoBoxScreen | DecoCartScreen => 'handle' in made),
    new IdeaTreeScreen(() => world, () => {}, 0),
    new WardrobeScreen(testAvatar('a'), [], portraits, () => {}),
    new CharacterScreen([], new Set(), portraits, () => {}),
    new TitleScreen([], () => {}),
    new PauseScreen(new Settings(), () => {}),
    controls().screen,
  ];
  const words = new Set<string>(Object.values(TEXT));
  for (const screen of screens)
    for (const button of buttons(screen.el)) expect(words, button.dataset.id).toContain(button.getAttribute('aria-label'));
});

test('animal store: animals from the snow are not for sale', () => {
  const { screen } = store();
  expect(screen.el.querySelector('[data-id=penguin], [data-id=fox]')).toBeNull();
});

test('animal card: a penguin is offered the fish in the basket, at most three kinds, and can eat them', () => {
  const { world } = card();
  Object.assign(world.animals[0]!, { kind: 'penguin' });
  for (const id of ['perch', 'goldfish', 'arcticChar', 'icefish'] as const) mine(world).basket[id].normal = 1;
  const screen = new AnimalCard(() => world, (c) => step(world, [c]), 0, 1, () => 'Space');
  const fish = () => buttons(screen.el).map((b) => b.dataset.id!).filter((id) => ['perch', 'goldfish', 'arcticChar', 'icefish'].includes(id));
  expect(fish()).toHaveLength(3);
  const food = fish()[0] as 'perch';
  choose(screen, food);
  expect(mine(world).basket[food].normal).toBe(0);
  expect(world.animals[0]!.fed).toBeTruthy();
});

test('title and pause offer the full screen, and say what it does now', () => {
  const full = { possible: true, state: 'off' as 'off' | 'on' | 'waiting', toggle: vi.fn() };
  const label = (screen: { el: HTMLElement }) => screen.el.querySelector('[data-id=fullScreen]')?.getAttribute('aria-label');
  const picked: unknown[] = [];
  for (const screen of [new TitleScreen([], (p) => picked.push(p), full), new PauseScreen(new Settings(), (p) => picked.push(p), full)]) {
    full.state = 'off';
    screen.refresh();
    expect(label(screen)).toBe(TEXT.fullScreen);
    full.toggle.mockClear();
    screen.el.querySelector<HTMLElement>('[data-id=fullScreen]')!.click();
    expect(full.toggle).toHaveBeenCalledTimes(1);
    full.state = 'on';
    screen.refresh();
    expect(label(screen)).toBe(TEXT.leaveFullScreen);
    full.state = 'waiting';
    screen.refresh();
    expect(label(screen)).toBe(TEXT.touchScreen);
  }
  expect(picked).toEqual([]);
  expect(label(new TitleScreen([], () => {}, { ...full, possible: false }))).toBeUndefined();
  expect(label(new PauseScreen(new Settings(), () => {}, { ...full, possible: false }))).toBeUndefined();
});

test('farm board: a larger field and house for coins, and every colour for free', () => {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  mine(world).coins = 100;
  const screen = new FarmScreen(() => world, (c) => void step(world, [c]), 0, () => 'Space');
  expect(buttons(screen.el).map((b) => b.dataset.id)).toEqual(['field', 'house', 'roof', 'walls', 'door', 'mat', 'fence', 'edge', 'back']);
  choose(screen, 'house');
  expect(world.farms[0]!.house, 'too few coins').toBe(0);
  choose(screen, 'field');
  expect([world.farms[0]!.field, mine(world).coins]).toEqual([1, 20]);
  choose(screen, 'roof');
  expect(buttons(screen.el)).toHaveLength(12);
  choose(screen, 'paint3');
  expect([world.farms[0]!.paint.roof, mine(world).coins]).toEqual([3, 20]);
  choose(screen, 'own');
  expect(world.farms[0]!.paint.roof).toBeNull();
  expect(screen.handle(input({ press: 'hop' }))).toBe('stay');
  choose(screen, 'fence');
  choose(screen, 'paint10');
  expect(world.farms[0]!.paint.fence, 'all colours').toBe(10);
  expect(choose(screen, 'back')).toBe('stay');
  expect(screen.handle(input({ press: 'hop' }))).toBe('close');
});

test('catalogue: a farmhouse has its own wallpaper', () => {
  const { world, screen } = catalog(3);
  choose(screen, 'wall');
  choose(screen, 'wall1');
  expect([world.home.rooms[0]!.wall, world.farms[0]!.rooms[0]!.wall]).toEqual([0, 1]);
  expect(screen.el.querySelector('.on')).toHaveProperty('dataset.id', 'wall1');
});
