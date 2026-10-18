import { customType, index, integer, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { idColumn, timestamps } from './_shared.js'
import { clinics } from './clinics.js'
import { pets } from './pets.js'
import { users } from './users.js'

/** Postgres `bytea`; the driver hands it over as a Buffer both ways. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea'
  },
})

// One current photo per pet, stored in the database (ADR 0011): bytes plus the metadata needed to
// serve it (type, size, hash for ETag). `pets.photo_updated_at` is the denormalised marker the
// list endpoints read so they never touch the bytes.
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
  (t) => [uniqueIndex('pet_photos_pet_unique').on(t.petId), index('pet_photos_clinic_idx').on(t.clinicId)],
)

export type PetPhoto = typeof petPhotos.$inferSelect
export type NewPetPhoto = typeof petPhotos.$inferInsert
