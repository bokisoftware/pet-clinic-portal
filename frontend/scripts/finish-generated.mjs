import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'src/api/generated';
const DIRECTIVE = '// @ts-nocheck\n';
const RUNTIME_DIRS = ['client', 'core'];
const RUNTIME_FILES = ['msw.gen.ts'];

function filesIn(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

function markUnchecked(path) {
  const text = readFileSync(path, 'utf8');
  if (!text.startsWith(DIRECTIVE)) writeFileSync(path, DIRECTIVE + text);
}

for (const service of readdirSync(ROOT)) {
  const base = join(ROOT, service);
  for (const dir of RUNTIME_DIRS) for (const path of filesIn(join(base, dir))) markUnchecked(path);
  for (const file of RUNTIME_FILES) markUnchecked(join(base, file));
}
