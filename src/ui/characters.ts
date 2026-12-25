import { TEXT } from '../data/en';
import type { Portraits } from '../render/portraits';
import { MAX_AVATARS } from '../sim/players';
import type { Avatar } from '../sim/types';
import { el, picture } from './dom';
import { emblemMark } from './emblem';
import { icon } from './icons';
import { backItem, MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

/** "Who are you?" The village's characters, and room for someone new. */
export class CharacterScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid: MenuGrid;
  private readonly free: Avatar[];
  private readonly canvases: HTMLCanvasElement[];
  private time = 0;

  constructor(
    avatars: Avatar[],
    playing: Set<string>,
    private readonly portraits: Portraits,
    private readonly onPick: (pick: Avatar | 'new' | 'back') => void,
    backButton: () => string = () => '',
  ) {
    this.free = avatars.filter((avatar) => !playing.has(avatar.id));
    this.canvases = this.free.map(() => Object.assign(el('canvas', 'portrait'), { width: 180, height: 230 }));
    const items: MenuItem[] = this.free.map((avatar, i) => ({
      id: avatar.id,
      icon: this.canvases[i]!,
      label: avatar.name || TEXT.character,
      enabled: true,
      extra: emblemMark(avatar, 'emblem owner'),
    }));
    if (avatars.length < MAX_AVATARS) items.push({ id: 'new', icon: 'plus', label: TEXT.newCharacter, enabled: true });
    items.push(backItem(backButton()));
    this.grid = new MenuGrid(items, 3);
    this.grid.onClick = (id) => this.pick(id);
    this.el = el('div', 'panel characters', el('div', 'heading', picture(icon('face'))), this.grid.el);
  }

  refresh(seconds: number): void {
    this.time += seconds;
    this.free.forEach((avatar, i) => {
      const chosen = this.grid.current?.id === avatar.id;
      this.portraits.draw(avatar, this.canvases[i]!, { turn: 0, pose: chosen ? 'wave' : 'idle', time: this.time });
    });
  }

  private pick(id: string): void {
    this.onPick(id === 'new' || id === 'back' ? id : this.free.find((avatar) => avatar.id === id)!);
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (input.pressed.has('hop')) {
      this.onPick('back');
      return 'close';
    }
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('do') && this.grid.current) this.pick(this.grid.current.id);
    return 'stay';
  }
}
