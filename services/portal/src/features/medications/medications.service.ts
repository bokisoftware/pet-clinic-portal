import type { Actor } from '../../common/auth/actor.js';
import { ForbiddenError } from '../../common/http/errors.js';
import type { MedicationsRepo } from './medications.repository.js';
import type { Medication } from '../../db/schema/medications.js';

export type MedicationView = Medication;

const DEFAULT_RESULTS = 15;
const MAX_RESULTS = 30;
const MIN_QUERY_LENGTH = 2;

const SPECIES_WORD: Record<string, string> = {
  dog: 'Dog',
  cat: 'Cat',
  rabbit: 'Rabbit',
  bird: 'Bird',
  reptile: 'Reptile',
};

export class MedicationsService {
  constructor(private readonly medications: MedicationsRepo) {}

  async search(
    actor: Actor,
    query: string,
    species: string | undefined,
    limit = DEFAULT_RESULTS,
  ): Promise<MedicationView[]> {
    if (actor.role === 'admin') throw new ForbiddenError('Medication search is for clinics and owners');
    const term = query.trim();
    if (term.length < MIN_QUERY_LENGTH) return [];
    return this.medications.search(
      term,
      species ? SPECIES_WORD[species] : undefined,
      Math.min(limit, MAX_RESULTS),
    );
  }
}
