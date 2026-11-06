import { readFileSync } from 'node:fs';
import { Type } from '@sinclair/typebox';
import { parseOrThrow } from '../../../common/http/validation.js';
import type { NewMedication } from '../../schema/medications.js';

const Nullable = <T extends Parameters<typeof Type.Union>[0][number]>(schema: T) =>
  Type.Union([schema, Type.Null()]);

const MedicationsFile = Type.Object({
  products: Type.Array(
    Type.Object({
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
    }),
  ),
});

export function medicationRows(): NewMedication[] {
  const raw: unknown = JSON.parse(readFileSync(new URL('../medications.json', import.meta.url), 'utf8'));
  return parseOrThrow(MedicationsFile, raw, 'medications.json is invalid').products.map((product) => ({
    ...product,
    searchText: [product.name, ...product.activeSubstances].join(' ').toLowerCase(),
  }));
}
