import { TEXT } from '../data/en';
import { ANY_PAD_DO } from '../input/bindings';
import { icon } from './icons';

type Child = Node | string | null;

/** Makes an element. Text children are always text, never markup. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  for (const child of children) if (child !== null) element.append(child);
  return element;
}

/** A picture made of our own markup. */
export function picture(svg: string, className = 'icon'): HTMLElement {
  const element = el('span', className);
  element.innerHTML = svg;
  return element;
}

/** The name of a button or key. When the player picks up another device, it changes along. */
export const buttonCap = (action: 'hop' | 'prev' | 'next', name: string): HTMLElement => {
  const cap = el('span', 'cap', name);
  cap.dataset.action = action;
  return cap;
};

/** Tells which button to press on a controller. Browsers hide a controller until then, so this may not wait for one. */
export const pressDo = (className: string, why: string): HTMLElement =>
  el('div', className, picture(icon('pad')), el('span', 'label', TEXT.press), el('span', 'cap round', ANY_PAD_DO), el('span', 'label', why));

export function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

/** Restarts a CSS animation class. */
export function animate(element: HTMLElement, className: string): void {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}
