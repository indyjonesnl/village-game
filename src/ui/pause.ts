import { TEXT } from '../data/en';
import { type Settings, type Volume, VOLUME_STEPS } from '../settings';
import type { FullScreenSwitch } from '../fullscreen';
import { el } from './dom';
import { fullScreenItem, MenuGrid, type MenuInput, type MenuItem, showFullScreen, type Screen } from './menu';

export type PausePick = 'play' | 'leave' | 'wardrobe' | 'controls' | 'home';

export class PauseScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid: MenuGrid;

  constructor(
    private readonly settings: Settings,
    private readonly onPick: (pick: PausePick) => void,
    private readonly full?: FullScreenSwitch,
  ) {
    this.grid = new MenuGrid(this.items(), 8);
    this.grid.onClick = (id) => this.choose(id);
    this.el = el('div', 'panel pause', this.grid.el);
  }

  private items(): MenuItem[] {
    const volume = (kind: Volume): MenuItem => {
      const level = VOLUME_STEPS.filter((step) => step > 0 && step <= this.settings[kind] + 0.001).length;
      const dots = el('div', 'dots', ...[1, 2, 3, 4].map((n) => el('span', n <= level ? 'dot on' : 'dot')));
      return { id: kind, icon: kind, label: TEXT[kind], enabled: true, extra: dots };
    };
    return [
      { id: 'play', icon: 'play', label: TEXT.play, enabled: true },
      { id: 'wardrobe', icon: 'wardrobe', label: TEXT.wardrobe, enabled: true },
      volume('music'),
      volume('sound'),
      ...fullScreenItem(this.full),
      { id: 'controls', icon: 'controls', label: TEXT.controls, enabled: true },
      { id: 'leave', icon: 'leave', label: TEXT.leave, enabled: true },
      { id: 'home', icon: 'home', label: TEXT.home, enabled: true },
    ];
  }

  private choose(id: string): void {
    if (id === 'music' || id === 'sound') {
      this.settings.cycle(id);
      this.grid.setItems(this.items());
    } else if (id === 'fullScreen') void this.full?.toggle();
    else this.onPick(id as PausePick);
  }

  refresh(): void {
    showFullScreen(this.grid, this.full);
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (input.pressed.has('hop') || input.pressed.has('pause')) {
      this.onPick('play');
      return 'close';
    }
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('do')) this.choose(this.grid.current!.id);
    return 'stay';
  }
}
