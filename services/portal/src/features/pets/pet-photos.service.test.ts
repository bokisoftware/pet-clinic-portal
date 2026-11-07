import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeOwnersRepository } from '../../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../../test/fakes/pets.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import type { Actor } from '../../common/auth/actor.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../common/http/errors.js';
import type { PetPhotoMeta, PetPhotosRepo } from './pet-photos.repository.js';
import type { NewPetPhoto, PetPhoto } from '../../db/schema/pet-photos.js';
import { PetPhotosService } from './pet-photos.service.js';

const CLINIC_A = 'clinic-a';
const CLINIC_B = 'clinic-b';
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16)]);

class InMemoryPetPhotos implements PetPhotosRepo {
  rows: PetPhoto[] = [];

  async upsert(row: NewPetPhoto, now: Date): Promise<PetPhotoMeta> {
    this.rows = this.rows.filter((photo) => photo.petId !== row.petId);
    const saved: PetPhoto = {
      id: `photo-${row.petId}`,
      clinicId: row.clinicId,
      petId: row.petId,
      contentType: row.contentType,
      byteSize: row.byteSize,
      sha256: row.sha256,
      data: row.data,
      uploadedByUserId: row.uploadedByUserId ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.push(saved);
    const { data: _data, ...meta } = saved;
    return meta;
  }

  async findByPet(clinicId: string, petId: string): Promise<PetPhoto | undefined> {
    return this.rows.find((photo) => photo.clinicId === clinicId && photo.petId === petId);
  }

  async remove(clinicId: string, petId: string): Promise<boolean> {
    const before = this.rows.length;
    this.rows = this.rows.filter((photo) => !(photo.clinicId === clinicId && photo.petId === petId));
    return this.rows.length < before;
  }
}

describe('PetPhotosService', () => {
  let photos: InMemoryPetPhotos;
  let clock: FakeClock;
  let service: PetPhotosService;
  let mia: Actor;
  let sam: Actor;
  let petId: string;

  beforeEach(async () => {
    const users = new FakeUsersRepository();
    const owners = new FakeOwnersRepository(users);
    const pets = new FakePetsRepository(owners, users);
    photos = new InMemoryPetPhotos();
    clock = new FakeClock();
    service = new PetPhotosService(pets, owners, photos, clock);
    const owner = async (email: string) => {
      const { owner: created, user } = await owners.createWithUser(
        { clinicId: CLINIC_A, email, passwordHash: 'h', role: 'owner', displayName: email },
        { phone: '1' },
      );
      return { actor: { sub: user.id, role: 'owner' as const, clinicId: CLINIC_A }, ownerId: created.id };
    };
    const miaRow = await owner('mia@x');
    mia = miaRow.actor;
    sam = (await owner('sam@x')).actor;
    const pet = await pets.create({
      ownerId: miaRow.ownerId,
      clinicId: CLINIC_A,
      name: 'Max',
      species: 'dog',
      sex: 'male',
    });
    petId = pet.id;
  });

  it('stores the sniffed type and a content hash, and stamps the pet', async () => {
    const pet = await service.upload(mia, petId, { data: JPEG });
    expect(pet.photoUpdatedAt).toEqual(clock.now());
    const stored = await service.get(mia, petId);
    expect(stored).toMatchObject({
      contentType: 'image/jpeg',
      byteSize: JPEG.length,
      uploadedByUserId: mia.sub,
    });
    expect(stored.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('refuses files that are not images', async () => {
    await expect(service.upload(mia, petId, { data: Buffer.from('not an image at all') })).rejects.toThrow(
      ValidationError,
    );
    expect(photos.rows).toHaveLength(0);
  });

  it("keeps owners away from another owner's pet and vets of other clinics away from the patient", async () => {
    await expect(service.upload(sam, petId, { data: JPEG })).rejects.toThrow(ForbiddenError);
    const otherVet: Actor = { sub: 'vet-b', role: 'vet', clinicId: CLINIC_B };
    await expect(service.get(otherVet, petId)).rejects.toThrow(NotFoundError);
  });

  it('lets a vet of the clinic replace the photo and the owner remove it', async () => {
    const vet: Actor = { sub: 'vet-a', role: 'vet', clinicId: CLINIC_A };
    await service.upload(vet, petId, { data: JPEG });
    expect((await service.get(mia, petId)).uploadedByUserId).toBe('vet-a');
    expect((await service.remove(mia, petId)).photoUpdatedAt).toBeNull();
    await expect(service.get(mia, petId)).rejects.toThrow(NotFoundError);
    await expect(service.remove(mia, petId)).rejects.toThrow(NotFoundError);
  });
});
