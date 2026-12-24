import { TEXT, type TextKey } from '../data/en';
import { LESSONS, SCHOOL_PRESENTS } from '../data/school';
import { countingLesson, nextLesson, pairsLesson, tuneLesson } from '../sim/lessons';
import { playerAt } from '../sim/players';
import { levelOf } from '../sim/school';
import type { Command } from '../sim/step';
import type { LessonId, Slot, World } from '../sim/types';
import { animate, el, picture } from './dom';
import { icon, type IconName } from './icons';
import { countingGame, type Lesson, nextGame, PairsGame, type Play, TuneGame } from './lessons';
import { backItem, MenuGrid, type MenuInput, type Screen } from './menu';

const GAMES: Record<LessonId, { icon: IconName; text: TextKey }> = {
  counting: { icon: 'counting', text: 'countingGame' },
  pairs: { icon: 'pairs', text: 'pairsGame' },
  next: { icon: 'nextGame', text: 'nextGame' },
  tune: { icon: 'tuneGame', text: 'tuneGame' },
};
const TUNES = 3;

/** Four little games. Each child has levels of their own, which nobody ever sees. */
export class SchoolScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 5);
  private readonly stars = el('div', 'detail');
  private readonly body = el('div', 'class');
  private lesson: { id: LessonId; game: Lesson } | null = null;
  private leaving = false;

  constructor(
    private readonly world: () => World,
    private readonly send: (command: Command) => void,
    private readonly slot: Slot,
    private readonly backButton: () => string = () => '',
    private readonly play: Play = () => {},
    private readonly dice: { rng: number } = { rng: Math.floor(Math.random() * 2 ** 32) },
  ) {
    this.el = el('div', 'panel school', el('div', 'heading', picture(icon('school')), this.stars), this.body);
    this.grid.setItems([...LESSONS.map((id) => ({ id, icon: GAMES[id].icon, label: TEXT[GAMES[id].text], enabled: true })), backItem(this.backButton())]);
    this.grid.onClick = (id) => this.choose(id);
    this.showList();
  }

  private showList(): void {
    this.lesson = null;
    const { stars } = this.world().school;
    const next = SCHOOL_PRESENTS.find((present) => present.stars > stars);
    this.stars.replaceChildren(picture(icon('star')), el('span', 'number', next ? `${stars}/${next.stars}` : String(stars)), ...(next ? [picture(icon('present'))] : []));
    this.body.replaceChildren(this.grid.el);
  }

  private start(id: LessonId): void {
    const { world, play, dice } = this;
    const level = levelOf(world(), playerAt(world(), this.slot)?.avatarId ?? '', id);
    const back = backItem(this.backButton());
    const game = {
      counting: () => countingGame(countingLesson(dice, level), level, play, back),
      pairs: () => new PairsGame(pairsLesson(dice, level), play, back),
      next: () => nextGame(nextLesson(dice, level), play, back),
      tune: () => new TuneGame(Array.from({ length: TUNES }, () => tuneLesson(dice, level)), play, back),
    }[id]();
    game.grid.onClick = (item) => this.choose(item);
    this.lesson = { id, game };
    this.body.replaceChildren(game.el);
  }

  private choose(id: string): void {
    if (this.lesson) return id === 'back' ? this.showList() : this.lesson.game.choose(id);
    if (id === 'back') this.leaving = true;
    else this.start(id as LessonId);
  }

  refresh(seconds = 0): void {
    if (!this.lesson) return;
    const { id, game } = this.lesson;
    game.tick(seconds);
    if (!game.done) return;
    this.send({ type: 'lesson', slot: this.slot, game: id, mistakes: game.mistakes });
    this.showList();
    animate(this.stars, 'pop');
  }

  handle(input: MenuInput): 'stay' | 'close' {
    if (this.leaving) return 'close';
    if (input.pressed.has('hop')) {
      if (!this.lesson) return 'close';
      this.showList();
      return 'stay';
    }
    const grid = this.lesson?.game.grid ?? this.grid;
    grid.move(input.dx, input.dz);
    if (input.pressed.has('do')) this.choose(grid.current!.id);
    return this.leaving ? 'close' : 'stay';
  }
}
