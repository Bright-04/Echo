import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const RESULTS = join(HERE, 'results');

export const CHECKS = [
  { id: 'static', name: 'Lint and types' },
  { id: 'backend', name: 'Backend tests' },
  { id: 'frontend', name: 'Frontend tests' },
  { id: 'e2e', name: 'End-to-end tests' },
  { id: 'load', name: 'Load test' },
];

/** Every `NN-name.patch` in this folder. The first line of a patch says what the bug does. */
export function bugs() {
  return readdirSync(HERE)
    .filter((file) => file.endsWith('.patch'))
    .sort()
    .map((file) => {
      const [, number, id] = /^(\d+)-(.+)\.patch$/.exec(file);
      const path = join(HERE, file);
      return { number, id, file: path, description: readFileSync(path, 'utf8').split('\n', 1)[0] };
    });
}
