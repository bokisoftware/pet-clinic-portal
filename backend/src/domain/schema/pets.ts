import {
  boolean,
  date,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { idColumn, timestamps } from './_shared.js'
import { clinics } from './clinics.js'
import { owners } from './owners.js'

export const petSpecies = pgEnum('pet_species', ['dog', 'cat', 'rabbit', 'bird', 'reptile', 'other'])
export const petSex = pgEnum('pet_sex', ['male', 'female', 'unknown'])
export type PetSpecies = (typeof petSpecies.enumValues)[number]
export type PetSex = (typeof petSex.enumValues)[number]

// A pet belongs to one owner; clinic_id copies the owner's at creation and never changes (section 6).
export const pets = pgTable(
  'pets',
  {
    id: idColumn(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => owners.id),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id),
    name: text('name').notNull(),
    species: petSpecies('species').notNull(),
    breed: text('breed'),
    sex: petSex('sex').notNull(),
    birthDate: date('birth_date'),
    neutered: boolean('neutered').notNull().default(false),
    microchip: text('microchip'),
    archivedAt: timestamp('archived_at', { withTimezone: true }), // soft delete
    photoUpdatedAt: timestamp('photo_updated_at', { withTimezone: true }), // set when pet_photos row changes (ADR 0011)
    ...timestamps,
  },
  (t) => [
    // Same animal legitimately exists as a separate patient at a second clinic.
    uniqueIndex('pets_clinic_microchip_unique').on(t.clinicId, t.microchip),
    index('pets_owner_idx').on(t.ownerId),
    index('pets_clinic_idx').on(t.clinicId),
  ],
)

export type Pet = typeof pets.$inferSelect
export type NewPet = typeof pets.$inferInsert
