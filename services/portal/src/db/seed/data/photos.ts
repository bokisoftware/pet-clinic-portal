import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { NewPetPhoto } from '../../schema/pet-photos.js';
import { must, type Manifest } from '../manifest.js';

const ASSETS: { pet: string; file: string; contentType: string }[] = [
  { pet: 'max', file: 'dog.avif', contentType: 'image/avif' },
  { pet: 'luna', file: 'cat.jpg', contentType: 'image/jpeg' },
];

export function photoRows(manifest: Manifest, now: Date): NewPetPhoto[] {
  return ASSETS.map((asset) => {
    const pet = must(manifest.pets, asset.pet, 'pets');
    const data = readFileSync(new URL(`../assets/${asset.file}`, import.meta.url));
    return {
      clinicId: must(manifest.clinics, pet.clinic, 'clinics').id,
      petId: pet.id,
      contentType: asset.contentType,
      byteSize: data.length,
      sha256: createHash('sha256').update(data).digest('hex'),
      data,
      uploadedByUserId: must(manifest.users, must(manifest.owners, pet.owner, 'owners').user, 'users').id,
      createdAt: now,
      updatedAt: now,
    };
  });
}
