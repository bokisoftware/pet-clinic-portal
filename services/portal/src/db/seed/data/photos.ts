import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { NewOwner } from '../../schema/owners.js';
import type { NewPetPhoto } from '../../schema/pet-photos.js';
import type { NewPet } from '../../schema/pets.js';

type Asset = { data: Buffer; sha256: string };

const assets = new Map<string, Asset>();

const SPECIES_DEFAULT: Record<string, string> = {
  dog: 'mixed-breed',
  cat: 'domestic-shorthair',
  rabbit: 'holland-lop',
  bird: 'cockatiel',
  reptile: 'bearded-dragon',
};

function photoIndex(): Record<string, string[]> {
  const raw: unknown = JSON.parse(
    readFileSync(new URL('../assets/pets/index.json', import.meta.url), 'utf8'),
  );
  if (typeof raw !== 'object' || raw === null) throw new Error('seed: pets/index.json is not an object');
  return Object.fromEntries(
    Object.entries(raw).map(([breed, files]) => [breed, Array.isArray(files) ? files.map(String) : []]),
  );
}

function asset(file: string): Asset {
  const known = assets.get(file);
  if (known) return known;
  const data = readFileSync(new URL(`../assets/pets/${file}`, import.meta.url));
  const loaded = { data, sha256: createHash('sha256').update(data).digest('hex') };
  assets.set(file, loaded);
  return loaded;
}

export function breedSlug(breed: string | null | undefined): string {
  return (breed ?? '')
    .toLowerCase()
    .replace(/[^a-z]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function photoRows(pets: NewPet[], owners: NewOwner[], now: Date): NewPetPhoto[] {
  const index = photoIndex();
  const ownerUser = new Map(owners.map((owner) => [owner.id ?? '', owner.userId]));
  const seen = new Map<string, number>();
  const rows: NewPetPhoto[] = [];
  for (const pet of pets) {
    const breed = index[breedSlug(pet.breed)] ? breedSlug(pet.breed) : (SPECIES_DEFAULT[pet.species] ?? '');
    const files = index[breed] ?? [];
    if (files.length === 0 || pet.id === undefined) continue;
    const key = `${pet.clinicId}:${breed}`;
    const position = seen.get(key) ?? 0;
    seen.set(key, position + 1);
    const { data, sha256 } = asset(files[position % files.length] ?? '');
    rows.push({
      clinicId: pet.clinicId,
      petId: pet.id,
      contentType: 'image/jpeg',
      byteSize: data.length,
      sha256,
      data,
      uploadedByUserId: ownerUser.get(pet.ownerId) ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }
  return rows;
}
