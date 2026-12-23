import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const FORBIDDEN = /from 'three|Math\.random|\bDate\b|\bwindow\b|\bdocument\b/;

test('rules and data never touch the browser, the clock or real randomness', () => {
  const files = ['src/sim', 'src/data'].flatMap((dir) =>
    readdirSync(dir)
      .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
      .map((name) => `${dir}/${name}`),
  );
  expect(files.length).toBeGreaterThan(3);
  expect(files.filter((path) => FORBIDDEN.test(readFileSync(path, 'utf8')))).toEqual([]);
});
