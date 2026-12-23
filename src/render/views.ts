export interface View {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Screen areas for one or two players, side by side. */
export function viewports(count: 1 | 2, width: number, height: number): View[] {
  if (count === 1) return [{ x: 0, y: 0, width, height }];
  const left = Math.floor(width / 2);
  return [
    { x: 0, y: 0, width: left, height },
    { x: left, y: 0, width: width - left, height },
  ];
}
