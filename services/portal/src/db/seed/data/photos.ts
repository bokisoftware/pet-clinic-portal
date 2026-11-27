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

export type PhotoRule = { keep: ReadonlySet<string>; skip: ReadonlySet<string> };

function nameRank(name: string): string {
  return createHash('sha256').update(name).digest('hex');
}

export function petsWithPhoto(pets: NewPet[], rule: PhotoRule): Set<string> {
  const chosen = new Set<string>();
  const byClinic = new Map<string, NewPet[]>();
  for (const pet of pets) byClinic.set(pet.clinicId, [...(byClinic.get(pet.clinicId) ?? []), pet]);
  for (const inClinic of byClinic.values()) {
    const pinned = inClinic.filter((pet) => rule.keep.has(pet.id ?? ''));
    const free = inClinic
      .filter((pet) => !rule.keep.has(pet.id ?? '') && !rule.skip.has(pet.id ?? ''))
      .sort((first, second) => nameRank(first.name).localeCompare(nameRank(second.name)));
    const wanted = Math.max(Math.round(inClinic.length / 2) - pinned.length, 0);
    for (const pet of [...pinned, ...free.slice(0, wanted)]) if (pet.id) chosen.add(pet.id);
  }
  return chosen;
}

export function photoRows(pets: NewPet[], owners: NewOwner[], now: Date, rule: PhotoRule): NewPetPhoto[] {
  const index = photoIndex();
  const chosen = petsWithPhoto(pets, rule);
  const ownerUser = new Map(owners.map((owner) => [owner.id ?? '', owner.userId]));
  const seen = new Map<string, number>();
  const rows: NewPetPhoto[] = [];
  for (const pet of pets) {
    const breed = index[breedSlug(pet.breed)] ? breedSlug(pet.breed) : (SPECIES_DEFAULT[pet.species] ?? '');
    const files = index[breed] ?? [];
    if (files.length === 0 || pet.id === undefined || !chosen.has(pet.id)) continue;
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
