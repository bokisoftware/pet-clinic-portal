import { createHash } from 'node:crypto';
import { clinicFor, requireOwner, type Actor } from '../common/actor.js';
import { ForbiddenError, NotFoundError } from '../common/errors.js';
import { requireImage } from '../common/image.js';
import type { Clock } from '../common/time.js';
import type { OwnersRepo } from '../domain/repositories/owners.repository.js';
import type { PetPhotosRepo } from '../domain/repositories/pet-photos.repository.js';
import type { PetsRepo } from '../domain/repositories/pets.repository.js';
import type { PetPhoto } from '../domain/schema/pet-photos.js';
import type { Pet } from '../domain/schema/pets.js';

export type PhotoUpload = { data: Buffer };

export class PetPhotosService {
  constructor(
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly photos: PetPhotosRepo,
    private readonly clock: Clock,
  ) {}

  private async petFor(actor: Actor, petId: string, clinicIdForAdmin?: string): Promise<Pet> {
    if (actor.role === 'owner') {
      const owner = await requireOwner(this.owners, actor);
      const pet = await this.pets.findById(owner.clinicId, petId);
      if (!pet) throw new NotFoundError('Pet not found');
      if (pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner');
      return pet;
    }
    const pet = await this.pets.findById(clinicFor(actor, clinicIdForAdmin), petId);
    if (!pet) throw new NotFoundError('Patient not found');
    return pet;
  }

  async upload(actor: Actor, petId: string, upload: PhotoUpload, clinicId?: string): Promise<Pet> {
    const pet = await this.petFor(actor, petId, clinicId);
    const contentType = requireImage(upload.data);
    const now = this.clock.now();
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
    );
    return { ...pet, photoUpdatedAt: now };
  }

  async get(actor: Actor, petId: string, clinicId?: string): Promise<PetPhoto> {
    const pet = await this.petFor(actor, petId, clinicId);
    const photo = await this.photos.findByPet(pet.clinicId, pet.id);
    if (!photo) throw new NotFoundError('This pet has no photo');
    return photo;
  }

  async remove(actor: Actor, petId: string, clinicId?: string): Promise<Pet> {
    const pet = await this.petFor(actor, petId, clinicId);
    const removed = await this.photos.remove(pet.clinicId, pet.id, this.clock.now());
    if (!removed) throw new NotFoundError('This pet has no photo');
    return { ...pet, photoUpdatedAt: null };
  }
}
