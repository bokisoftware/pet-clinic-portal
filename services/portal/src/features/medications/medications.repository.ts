import { desc, sql } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import { medications, type Medication } from '../../db/schema/medications.js';

export interface MedicationsRepo {
  search(query: string, species: string | undefined, limit: number): Promise<Medication[]>;
}

export class MedicationsRepository implements MedicationsRepo {
  constructor(private readonly db: Db) {}

  async search(query: string, species: string | undefined, limit: number): Promise<Medication[]> {
    const term = query.toLowerCase();
    const escaped = term.replace(/[%_\\]/g, '\\$&');
    const order = [
      desc(sql`${medications.searchText} like ${`${escaped}%`}`),
      ...(species
        ? [
            desc(
              sql`exists (select 1 from unnest(${medications.targetSpecies}) s where s ilike ${`${species}%`})`,
            ),
          ]
        : []),
      desc(sql`word_similarity(${term}, ${medications.searchText})`),
      medications.name,
    ];
    const rows = await this.db
      .select({ medication: medications })
      .from(medications)
      .where(sql`${medications.searchText} like ${`%${escaped}%`} or ${term} <% ${medications.searchText}`)
      .orderBy(...order)
      .limit(limit);
    return rows.map((row) => row.medication);
  }
}
