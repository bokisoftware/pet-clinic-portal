import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { NewPetPhoto } from '../../schema/pet-photos.js'
import { must, type Manifest } from '../manifest.js'

// Seed photos (ADR 0011): the two images in ./assets, read next to this file in src and in dist
// (the Dockerfile copies the folder). Max gets the dog, Luna the cat; Rocky and Biscuit stay without.
const ASSETS: { pet: string; file: string; contentType: string }[] = [
  { pet: 'max', file: 'dog.avif', contentType: 'image/avif' },
  { pet: 'luna', file: 'cat.jpg', contentType: 'image/jpeg' },
]

export function photoRows(m: Manifest, now: Date): NewPetPhoto[] {
  return ASSETS.map((a) => {
    const pet = must(m.pets, a.pet, 'pets')
    const data = readFileSync(new URL(`../assets/${a.file}`, import.meta.url))
    return {
      clinicId: must(m.clinics, pet.clinic, 'clinics').id,
      petId: pet.id,
      contentType: a.contentType,
      byteSize: data.length,
      sha256: createHash('sha256').update(data).digest('hex'),
      data,
      uploadedByUserId: must(m.users, must(m.owners, pet.owner, 'owners').user, 'users').id,
      createdAt: now,
      updatedAt: now,
    }
  })
}
