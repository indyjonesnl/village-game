import { allowedHats, BOTTOMS, COLORS, EMBLEMS, EXTRAS, FACES, HAIRS, OWN_COLORS, randomAvatar, SHOES, SKINS, TOPS } from '../data/avatars';
import { TEXT } from '../data/en';
import type { Portraits } from '../render/portraits';
import type { Avatar, GiftHat } from '../sim/types';
import { buttonCap, el, picture } from './dom';
import { icon } from './icons';
import { MenuGrid, type MenuInput, type Screen } from './menu';

const PARTS = ['skin', 'face', 'hair', 'top', 'bottom', 'shoes', 'hat', 'extra', 'emblem'] as const;
type Part = (typeof PARTS)[number];
type ColorKey = 'color' | 'hairColor' | 'topColor' | 'bottomColor' | 'shoesColor';
const COLOR_OF: Partial<Record<Part, ColorKey>> = { hair: 'hairColor', top: 'topColor', bottom: 'bottomColor', shoes: 'shoesColor', emblem: 'color' };
const paints = (key: ColorKey): readonly string[] => (key === 'color' ? OWN_COLORS : COLORS);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Dressing up: left and right pick a part, up and down change it, Do and the shoulder buttons change its colour. */
export class WardrobeScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid(
    [
      { id: 'dice', icon: 'dice', label: TEXT.dice, enabled: true },
      ...PARTS.map((part) => ({ id: part, icon: part, label: TEXT[part], enabled: true })),
      { id: 'done', icon: 'tick', label: TEXT.done, enabled: true },
    ],
    11,
  );
  private readonly canvas = el('canvas', 'model');
  private readonly swatches = el('div', 'swatches');
  private readonly arrows = [picture(icon('up')), picture(icon('down'))] as const;
  private look: Avatar;
  private time = 0;
  private since = 9;
  private leaving = false;

  constructor(
    look: Avatar,
    private readonly gifts: GiftHat[],
    private readonly portraits: Portraits,
    private readonly onDone: (look: Avatar | null) => void,
    private readonly random: () => number = Math.random,
    /** What is printed on the buttons for the colour before and after. */
    private readonly buttonFor: (action: 'prev' | 'next') => string = () => '',
    /** The other characters of the village: nobody can have the same mark or own colour. */
    private readonly others: Avatar[] = [],
  ) {
    this.look = { ...look };
    this.canvas.width = 300;
    this.canvas.height = 380;
    this.el = el('div', 'panel wardrobe', el('div', 'stage', this.arrows[0], this.canvas, this.arrows[1]), this.swatches, this.grid.el);
    this.arrows[0].addEventListener('click', () => this.change(-1));
    this.arrows[1].addEventListener('click', () => this.change(1));
    this.grid.onClick = (id) => {
      if (id === 'done' || id === 'dice') this.leaving = this.press(id) === 'close';
      else this.showColors();
    };
    this.grid.select(3);
    this.showColors();
  }

  refresh(seconds: number): void {
    this.time += seconds;
    this.since += seconds;
    this.portraits.draw(this.look, this.canvas, { turn: Math.sin(this.time * 0.8) * 0.7 + (this.part === 'emblem' ? Math.PI : 0), pose: this.since < 0.5 ? 'hop' : 'idle', time: this.since < 0.5 ? this.since : this.time });
  }

  private options(part: Part): (number | GiftHat | null)[] {
    switch (part) {
      case 'skin': return range(SKINS.length);
      case 'face': return range(FACES);
      case 'hair': return range(HAIRS);
      case 'top': return range(TOPS);
      case 'bottom': return range(BOTTOMS);
      case 'shoes': return range(SHOES);
      case 'hat': return allowedHats(this.gifts);
      case 'extra': return [null, ...range(EXTRAS)];
      case 'emblem': return range(EMBLEMS.length).filter((i) => !this.others.some((other) => other.emblem === i));
    }
  }

  private get part(): Part | null {
    return PARTS.find((part) => part === this.grid.current?.id) ?? null;
  }

  private change(dir: number): void {
    const { part } = this;
    if (!part) return;
    const options = this.options(part);
    const next = (Math.max(0, options.indexOf(this.look[part])) + dir + options.length) % options.length;
    this.look = { ...this.look, [part]: options[next] };
    this.since = 0;
  }

  private taken(key: ColorKey, color: number): boolean {
    return key === 'color' && this.others.some((other) => other.color === color);
  }

  private recolor(dir: number): void {
    const key = this.part && COLOR_OF[this.part];
    if (!key) return;
    const count = paints(key).length;
    let next = this.look[key];
    do next = (next + dir + count) % count;
    while (this.taken(key, next));
    this.look = { ...this.look, [key]: next };
    this.showColors();
  }

  private showColors(): void {
    const key = this.part && COLOR_OF[this.part];
    for (const arrow of this.arrows) arrow.classList.toggle('off', !this.part);
    if (!key) return this.swatches.replaceChildren();
    const cap = (action: 'prev' | 'next', dir: number) => {
      const button = buttonCap(action, this.buttonFor(action));
      button.addEventListener('click', () => this.recolor(dir));
      return button;
    };
    this.swatches.replaceChildren(
      cap('prev', -1),
      ...paints(key).flatMap((color, i) => {
        if (this.taken(key, i)) return [];
        const swatch = el('span', i === this.look[key] ? 'swatch chosen' : 'swatch');
        swatch.style.background = color;
        swatch.addEventListener('click', () => {
          this.look = { ...this.look, [key]: i };
          this.showColors();
        });
        return [swatch];
      }),
      cap('next', 1),
    );
  }

  private press(id: string): 'stay' | 'close' {
    if (id === 'done') {
      this.onDone(this.look);
      return 'close';
    }
    if (id === 'dice') {
      // A surprise look keeps the mark: that is how everybody knows whose things are whose.
      this.look = { ...randomAvatar(this.random, this.look.id), name: this.look.name, emblem: this.look.emblem, color: this.look.color };
      this.since = 0;
    } else if (this.part && COLOR_OF[this.part]) this.recolor(1);
    else this.change(1);
    this.showColors();
    return 'stay';
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (this.leaving) return 'close';
    if (input.pressed.has('hop')) {
      this.onDone(null);
      return 'close';
    }
    if (input.dx) {
      this.grid.move(input.dx, 0);
      this.showColors();
    }
    if (input.dz) this.change(input.dz);
    if (input.pressed.has('next')) this.recolor(1);
    if (input.pressed.has('prev')) this.recolor(-1);
    return input.pressed.has('do') ? this.press(this.grid.current!.id) : 'stay';
  }
}
