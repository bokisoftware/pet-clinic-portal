import { createHash } from 'node:crypto'
import { ForbiddenError, NotFoundError, ValidationError } from '../common/errors.js'
import type { Clock } from '../common/time.js'
import type { OwnersRepo } from '../domain/repositories/owners.repository.js'
import type { PetPhotosRepo } from '../domain/repositories/pet-photos.repository.js'
import type { PetsRepo } from '../domain/repositories/pets.repository.js'
import type { PetPhoto } from '../domain/schema/pet-photos.js'
import type { Pet } from '../domain/schema/pets.js'

// Pet photos (ADR 0011): one image per pet, stored in Postgres. Access follows the pet with the same
// rules as PetsService: owners reach their own pets, vets their clinic's patients, admins name a clinic.

export type Actor = { sub: string; role: 'owner' | 'vet' | 'admin'; clinicId?: string }

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024

export type PhotoUpload = { data: Buffer; declaredType?: string | undefined }

/** Image type from the magic bytes; the declared MIME type is never trusted. */
export function sniffImageType(
  data: Buffer,
): 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif' | null {
  if (data.length < 12) return null
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg'
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'image/png'
  if (data.subarray(0, 4).toString('ascii') === 'RIFF' && data.subarray(8, 12).toString('ascii') === 'WEBP')
    return 'image/webp'
  if (data.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = data.subarray(8, 12).toString('ascii')
    if (brand === 'avif' || brand === 'avis') return 'image/avif'
  }
  return null
}

export class PetPhotosService {
  constructor(
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly photos: PetPhotosRepo,
    private readonly clock: Clock,
  ) {}

  /** The pet the actor may see: owners their own (403 for another owner's), staff any patient of the clinic. */
  private async petFor(actor: Actor, petId: string, clinicIdForAdmin?: string): Promise<Pet> {
    if (actor.role === 'owner') {
      if (!actor.clinicId) throw new ForbiddenError('Owner account required')
      const owner = await this.owners.findByUserId(actor.clinicId, actor.sub)
      if (!owner) throw new ForbiddenError('Owner profile not found')
      const pet = await this.pets.findById(owner.clinicId, petId)
      if (!pet) throw new NotFoundError('Pet not found')
      if (pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner')
      return pet
    }
    let clinicId = actor.clinicId
    if (actor.role === 'admin') {
      if (!clinicIdForAdmin)
        throw new ValidationError('clinicId is required for admins', [
          { path: 'clinicId', message: 'Required' },
        ])
      clinicId = clinicIdForAdmin
    }
    if (!clinicId) throw new ForbiddenError('No clinic in token')
    const pet = await this.pets.findById(clinicId, petId)
    if (!pet) throw new NotFoundError('Patient not found')
    return pet
  }

  async upload(actor: Actor, petId: string, upload: PhotoUpload, clinicId?: string): Promise<Pet> {
    const pet = await this.petFor(actor, petId, clinicId)
    if (upload.data.length === 0)
      throw new ValidationError('The file is empty', [{ path: 'file', message: 'Empty file' }])
    if (upload.data.length > MAX_PHOTO_BYTES)
      throw new ValidationError('The file is too large', [{ path: 'file', message: 'Larger than 5 MB' }])
    const contentType = sniffImageType(upload.data)
    if (!contentType)
      throw new ValidationError('Unsupported image type', [
        { path: 'file', message: 'Use a JPEG, PNG, WebP or AVIF image' },
      ])
    const now = this.clock.now()
    await this.photos.upsert(
      {
        clinicId: pet.clinicId,
        petId: pet.id,
        contentType,
        byteSize: upload.data.length,
        sha256: createHash('sha256').update(upload.data).digest('hex'),
        data: upload.data,
        uploadedByUserId: actor.sub,
      },
      now,
    )
    return { ...pet, photoUpdatedAt: now }
  }

  async get(actor: Actor, petId: string, clinicId?: string): Promise<PetPhoto> {
    const pet = await this.petFor(actor, petId, clinicId)
    const photo = await this.photos.findByPet(pet.clinicId, pet.id)
    if (!photo) throw new NotFoundError('This pet has no photo')
    return photo
  }

  async remove(actor: Actor, petId: string, clinicId?: string): Promise<Pet> {
    const pet = await this.petFor(actor, petId, clinicId)
    const removed = await this.photos.remove(pet.clinicId, pet.id, this.clock.now())
    if (!removed) throw new NotFoundError('This pet has no photo')
    return { ...pet, photoUpdatedAt: null }
  }
}
