import { EMBLEMS, OWN_COLORS } from '../data/avatars';
import { EMBLEM_SHAPES } from '../data/emblems';
import type { Avatar } from '../sim/types';
import { picture } from './dom';

/** A character's own mark, white on their own colour. */
export function emblemMark({ emblem, color }: Pick<Avatar, 'emblem' | 'color'>, className = 'icon emblem'): HTMLElement {
  const parts = EMBLEM_SHAPES[EMBLEMS[emblem % EMBLEMS.length]!].map((part) =>
    'r' in part ? `<circle cx="${part.x}" cy="${part.y}" r="${part.r}"/>` : `<path d="M${part.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}z"/>`,
  );
  return picture(
    `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#fff"/><circle cx="24" cy="24" r="21.5" fill="${OWN_COLORS[color % OWN_COLORS.length]}"/><g fill="#fff" transform="translate(24 24) scale(0.66) translate(-24 -24)">${parts.join('')}</g></svg>`,
    className,
  );
}
