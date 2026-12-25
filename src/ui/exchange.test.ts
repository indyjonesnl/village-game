// @vitest-environment jsdom
import { expect, test, vi } from 'vitest';
import { OWN_COLORS } from '../data/avatars';
import { IDEAS } from '../data/ideas';
import { PLACES } from '../data/layout';
import type { Button } from '../input/device';
import { packOf } from '../sim/packs';
import { type Command, step } from '../sim/step';
import { testAvatar } from '../sim/testing';
import { createWorld } from '../sim/world';
import { ChestScreen, GiveScreen } from './exchange';
import { Hud } from './hud';
import { IdeaTreeScreen } from './ideaTree';
import type { MenuInput, Screen } from './menu';
import { WardrobeScreen } from './wardrobe';

const NOTHING: MenuInput = { dx: 0, dz: 0, pressed: new Set(), held: new Set(), seconds: 1 / 60 };
const press = (...buttons: Button[]): MenuInput => ({ ...NOTHING, pressed: new Set(buttons), held: new Set(buttons) });

function village() {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: { ...testAvatar('b'), emblem: 1, color: 1 } }]);
  for (const p of w.players) Object.assign(p, { x: PLACES.chest.x + p.slot * 0.8, z: PLACES.chest.z + 1.3 });
  return { w, send: (command: Command) => void step(w, [command]), a: packOf(w, w.players[0]!), b: packOf(w, w.players[1]!) };
}
const item = (screen: Screen, id: string) => screen.el.querySelector<HTMLElement>(`[data-id="${id}"]`);

test('a full chest opens to take things out; coins go by ten', () => {
  const { w, send, a } = village();
  w.chest.coins = 25;
  w.chest.seeds.pumpkin = 2;
  const screen = new ChestScreen(() => w, send, 0);
  item(screen, 'coins')!.click();
  expect([w.chest.coins, a.coins]).toEqual([15, 10]);
  item(screen, 'seeds.pumpkin')!.click();
  expect([w.chest.seeds.pumpkin, a.seeds.pumpkin]).toEqual([1, 1]);
});

test('the chest can be shared fairly, or taken by one', () => {
  const { w, send, a, b } = village();
  w.chest.coins = 21;
  const screen = new ChestScreen(() => w, send, 0);
  item(screen, 'share')!.click();
  expect([w.chest.coins, a.coins + b.coins, Math.abs(a.coins - b.coins)]).toEqual([0, 21, 1]);
});

test('an empty chest opens to put things in, and what runs out keeps its place', () => {
  const { w, send, a } = village();
  a.basket.carrot.normal = 1;
  a.basket.pumpkin.normal = 3;
  const screen = new ChestScreen(() => w, send, 0);
  item(screen, 'basket.carrot')!.click();
  expect([w.chest.basket.carrot.normal, a.basket.carrot.normal]).toEqual([1, 0]);
  expect(item(screen, 'basket.carrot')!.classList.contains('off')).toBe(true);
  screen.handle(press('do'));
  expect([w.chest.basket.carrot.normal, w.chest.basket.pumpkin.normal]).toEqual([1, 0]);
});

test('giving goes to the other child, and stops when they walk away', () => {
  const { w, send, a, b } = village();
  a.basket.strawberry.normal = 2;
  const screen = new GiveScreen(() => w, send, 0);
  item(screen, 'basket.strawberry')!.click();
  expect([a.basket.strawberry.normal, b.basket.strawberry.normal]).toEqual([1, 1]);
  expect(screen.handle(NOTHING)).toBe('stay');
  w.players[1]!.x += 10;
  expect(screen.handle(NOTHING)).toBe('close');
});

test('an idea has a piggy bank: both children fill it, and it is there when it is full', () => {
  const { w, send, a, b } = village();
  w.ideas = ['sunflower'];
  w.deeds.harvest = 99;
  const idea = IDEAS.find((i) => i.id === 'strawberry')!;
  a.coins = Math.floor(idea.coins / 2);
  b.coins = idea.coins;
  const pay = (slot: 0 | 1) => {
    const tree = new IdeaTreeScreen(() => w, send, slot);
    for (let i = 0; i < 20; i++) item(tree, 'strawberry')!.click();
    return tree;
  };
  const tree = pay(0);
  tree.refresh();
  expect([a.coins, w.savings.strawberry, w.ideas.includes('strawberry')]).toEqual([0, Math.floor(idea.coins / 2), false]);
  expect(tree.el.textContent).toContain(`${Math.floor(idea.coins / 2)}/${idea.coins}`);
  pay(1);
  expect([w.ideas.includes('strawberry'), b.coins]).toEqual([true, idea.coins - Math.ceil(idea.coins / 2)]);
});

test('wardrobe: marks and colours of the others are not on offer, and a surprise look keeps yours', () => {
  const others = [{ ...testAvatar('b'), emblem: 1, color: 1 }];
  let saved = testAvatar('a');
  const screen = new WardrobeScreen(saved, [], { draw: vi.fn() } as never, (look) => { if (look) saved = look; }, Math.random, undefined, others);
  item(screen, 'emblem')!.click();
  expect(screen.el.querySelectorAll('.swatch')).toHaveLength(OWN_COLORS.length - 1);
  screen.handle({ ...NOTHING, dz: 1 });
  screen.handle(press('do'));
  item(screen, 'dice')!.click();
  item(screen, 'done')!.click();
  expect([saved.emblem, saved.color]).toEqual([2, 2]);
});

test('each half of the screen shows its own coins and mark', () => {
  const { w, a, b } = village();
  a.coins = 5;
  b.coins = 70;
  const huds = ([0, 1] as const).map((slot) => {
    const hud = new Hud(slot, () => null, () => 'E');
    hud.update(w, 0.1, 'keysA', false);
    return hud.el;
  });
  expect(huds.map((hud) => hud.querySelector('.purse .number')!.textContent)).toEqual(['5', '70']);
  expect(huds[0]!.querySelector('.purse .emblem')!.innerHTML).not.toBe(huds[1]!.querySelector('.purse .emblem')!.innerHTML);
});
