import { FakeProvider } from '../../src/common/ai/providers/fake.provider.js';
import type { Db } from '../../src/domain/db.js';
import { runSeed } from '../../src/domain/seed/index.js';
import { loadManifest, must, type Manifest } from '../../src/domain/seed/manifest.js';

let cached: Manifest | undefined;

export function manifest(): Manifest {
  cached ??= loadManifest();
  return cached;
}

export const seedUser = (key: string) => must(manifest().users, key, 'users');
export const seedClinic = (key: string) => must(manifest().clinics, key, 'clinics');
export const seedOwner = (key: string) => must(manifest().owners, key, 'owners');
export const seedPet = (key: string) => must(manifest().pets, key, 'pets');
export const seedPassword = () => manifest().password;

export async function seedAll(db: Db, now = new Date()): Promise<void> {
  await runSeed(db, new FakeProvider(), now, { bulk: false });
}
