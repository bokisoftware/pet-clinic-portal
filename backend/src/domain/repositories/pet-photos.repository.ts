import { and, eq } from 'drizzle-orm'
import type { Db } from '../db.js'
import { petPhotos, type NewPetPhoto, type PetPhoto } from '../schema/pet-photos.js'
import { pets } from '../schema/pets.js'
import { inClinic } from './_scoped.js'

/** Everything about a photo except its bytes; enough to answer a conditional GET. */
export type PetPhotoMeta = Omit<PetPhoto, 'data'>

export interface PetPhotosRepo {
  /** Replaces the pet's photo (one per pet) and stamps `pets.photo_updated_at`. */
  upsert(row: NewPetPhoto, now: Date): Promise<PetPhotoMeta>
  findByPet(clinicId: string, petId: string): Promise<PetPhoto | undefined>
  /** Removes the photo and clears the marker; false when there was none. */
  remove(clinicId: string, petId: string, now: Date): Promise<boolean>
}

export class PetPhotosRepository implements PetPhotosRepo {
  constructor(private readonly db: Db) {}

  async upsert(row: NewPetPhoto, now: Date): Promise<PetPhotoMeta> {
    return this.db.transaction(async (tx) => {
      const [saved] = await tx
        .insert(petPhotos)
        .values(row)
        .onConflictDoUpdate({
          target: petPhotos.petId,
          set: {
            contentType: row.contentType,
            byteSize: row.byteSize,
            sha256: row.sha256,
            data: row.data,
            uploadedByUserId: row.uploadedByUserId ?? null,
            updatedAt: now,
          },
        })
        .returning({
          id: petPhotos.id,
          clinicId: petPhotos.clinicId,
          petId: petPhotos.petId,
          contentType: petPhotos.contentType,
          byteSize: petPhotos.byteSize,
          sha256: petPhotos.sha256,
          uploadedByUserId: petPhotos.uploadedByUserId,
          createdAt: petPhotos.createdAt,
          updatedAt: petPhotos.updatedAt,
        })
      if (!saved) throw new Error('upsert returned no row')
      await tx
        .update(pets)
        .set({ photoUpdatedAt: now })
        .where(inClinic(pets, row.clinicId, eq(pets.id, row.petId)))
      return saved
    })
  }

  async findByPet(clinicId: string, petId: string): Promise<PetPhoto | undefined> {
    const [row] = await this.db
      .select()
      .from(petPhotos)
      .where(inClinic(petPhotos, clinicId, eq(petPhotos.petId, petId)))
      .limit(1)
    return row
  }

  async remove(clinicId: string, petId: string, now: Date): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const deleted = await tx
        .delete(petPhotos)
        .where(and(inClinic(petPhotos, clinicId, eq(petPhotos.petId, petId))))
        .returning({ id: petPhotos.id })
      if (deleted.length === 0) return false
      await tx
        .update(pets)
        .set({ photoUpdatedAt: null, updatedAt: now })
        .where(inClinic(pets, clinicId, eq(pets.id, petId)))
      return true
    })
  }
}
