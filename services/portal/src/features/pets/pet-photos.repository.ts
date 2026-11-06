import { eq } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import { petPhotos, type NewPetPhoto, type PetPhoto } from '../../db/schema/pet-photos.js';
import { pets } from '../../db/schema/pets.js';
import { inClinic } from '../../db/scoped.js';

export type PetPhotoMeta = Omit<PetPhoto, 'data'>;

export interface PetPhotosRepo {
  upsert(row: NewPetPhoto, now: Date): Promise<PetPhotoMeta>;
  findByPet(clinicId: string, petId: string): Promise<PetPhoto | undefined>;
  remove(clinicId: string, petId: string, now: Date): Promise<boolean>;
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
        });
      if (!saved) throw new Error('upsert returned no row');
      await tx
        .update(pets)
        .set({ photoUpdatedAt: now })
        .where(inClinic(pets, row.clinicId, eq(pets.id, row.petId)));
      return saved;
    });
  }

  async findByPet(clinicId: string, petId: string): Promise<PetPhoto | undefined> {
    const [row] = await this.db
      .select()
      .from(petPhotos)
      .where(inClinic(petPhotos, clinicId, eq(petPhotos.petId, petId)))
      .limit(1);
    return row;
  }

  async remove(clinicId: string, petId: string, now: Date): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const deleted = await tx
        .delete(petPhotos)
        .where(inClinic(petPhotos, clinicId, eq(petPhotos.petId, petId)))
        .returning({ id: petPhotos.id });
      if (deleted.length === 0) return false;
      await tx
        .update(pets)
        .set({ photoUpdatedAt: null, updatedAt: now })
        .where(inClinic(pets, clinicId, eq(pets.id, petId)));
      return true;
    });
  }
}
