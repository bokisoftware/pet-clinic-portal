import { customType, index, integer, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { idColumn, timestamps } from './_shared.js';
import { clinics } from './clinics.js';
import { pets } from './pets.js';
import { users } from './users.js';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
});

export const petPhotos = pgTable(
  'pet_photos',
  {
    id: idColumn(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id),
    petId: uuid('pet_id')
      .notNull()
      .references(() => pets.id, { onDelete: 'cascade' }),
    contentType: text('content_type').notNull(),
    byteSize: integer('byte_size').notNull(),
    sha256: text('sha256').notNull(),
    data: bytea('data').notNull(),
    uploadedByUserId: uuid('uploaded_by_user_id').references(() => users.id),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('pet_photos_pet_unique').on(table.petId),
    index('pet_photos_clinic_idx').on(table.clinicId),
  ],
);

export type PetPhoto = typeof petPhotos.$inferSelect;
export type NewPetPhoto = typeof petPhotos.$inferInsert;
