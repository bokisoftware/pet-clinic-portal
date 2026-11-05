import { execFileSync } from 'node:child_process';
import { readFileSync, watchFile } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SERVICES = ['portal', 'billing', 'campaigns', 'insights', 'documents'];
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MERGE = fileURLToPath(new URL('merge-openapi.sh', import.meta.url));
const documents = SERVICES.map((service) => `${ROOT}${service}/openapi.json`);
let mergedFrom = '';

function merge() {
  const sources = documents.map((path) => readFileSync(path, 'utf8')).join('\n');
  if (sources === mergedFrom) return;
  mergedFrom = sources;
  try {
    execFileSync('sh', [MERGE], { stdio: 'inherit' });
  } catch {
    console.error('the documents do not merge; fix the conflict and save again');
  }
}

merge();
for (const path of documents) watchFile(path, { interval: 1000 }, merge);
