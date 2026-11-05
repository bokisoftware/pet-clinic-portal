import { execFileSync } from 'node:child_process';
import { readFileSync, watchFile } from 'node:fs';

const DOCUMENT = '../services/gateway/openapi.json';
let generatedFrom = '';

function regenerate() {
  const document = readFileSync(DOCUMENT, 'utf8');
  if (document === generatedFrom) return;
  generatedFrom = document;
  try {
    execFileSync('pnpm', ['exec', 'openapi-ts'], { stdio: 'inherit' });
    execFileSync('node', ['scripts/finish-generated.mjs'], { stdio: 'inherit' });
    console.log('client regenerated');
  } catch {
    console.error('client generation failed; fix the schema and save again');
  }
}

regenerate();
watchFile(DOCUMENT, { interval: 1000 }, regenerate);
