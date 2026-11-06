import { Type } from '@sinclair/typebox';
import { Nullable } from '../../common/schema.js';
import { SpeciesSchema } from '../pets/pets.schema.js';

export const MedicationResponse = Type.Object(
  {
    id: Type.String(),
    name: Type.String(),
    holder: Type.String(),
    activeSubstances: Type.Array(Type.String()),
    targetSpecies: Type.Array(Type.String()),
    category: Nullable(Type.String()),
    form: Nullable(Type.String()),
    therapeuticGroup: Nullable(Type.String()),
    controlled: Type.Boolean(),
    spcUrl: Nullable(Type.String()),
  },
  { title: 'Medication' },
);

export const MedicationListResponse = Type.Array(MedicationResponse);

export const MedicationsQuery = Type.Object({
  q: Type.String({ maxLength: 80 }),
  species: Type.Optional(SpeciesSchema),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 30 })),
});
