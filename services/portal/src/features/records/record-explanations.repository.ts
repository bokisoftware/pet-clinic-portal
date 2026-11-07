import { eq } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import {
  recordExplanations,
  type NewRecordExplanation,
  type RecordExplanationRow,
} from '../../db/schema/record-explanations.js';

export interface RecordExplanationsRepo {
  findByRecord(recordId: string): Promise<RecordExplanationRow | undefined>;
  save(row: NewRecordExplanation): Promise<RecordExplanationRow>;
}

export class RecordExplanationsRepository implements RecordExplanationsRepo {
  constructor(private readonly db: Db) {}

  async findByRecord(recordId: string): Promise<RecordExplanationRow | undefined> {
    const [row] = await this.db
      .select()
      .from(recordExplanations)
      .where(eq(recordExplanations.recordId, recordId))
      .limit(1);
    return row;
  }

  async save(row: NewRecordExplanation): Promise<RecordExplanationRow> {
    const [saved] = await this.db.insert(recordExplanations).values(row).onConflictDoNothing().returning();
    if (saved) return saved;
    const existing = await this.findByRecord(row.recordId);
    if (!existing) throw new Error('record explanation missing after insert');
    return existing;
  }
}
