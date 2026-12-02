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
} from 'drizzle-orm/pg-core';
import { idColumn, timestamps } from './_shared.js';
import { clinics } from './clinics.js';
import { owners } from './owners.js';
import { PET_SEXES, PET_SPECIES } from '../../domain/vocabulary.js';

export const petSpecies = pgEnum('pet_species', PET_SPECIES);
export const petSex = pgEnum('pet_sex', PET_SEXES);
export type { PetSex, PetSpecies } from '../../domain/vocabulary.js';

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
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    photoUpdatedAt: timestamp('photo_updated_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('pets_clinic_microchip_unique').on(table.clinicId, table.microchip),
    index('pets_owner_idx').on(table.ownerId),
    index('pets_clinic_idx').on(table.clinicId),
  ],
);

export type Pet = typeof pets.$inferSelect;
export type NewPet = typeof pets.$inferInsert;
