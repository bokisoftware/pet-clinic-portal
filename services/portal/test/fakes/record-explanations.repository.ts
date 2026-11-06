import type { RecordExplanationsRepo } from '../../src/features/records/record-explanations.repository.js';
import type { NewRecordExplanation, RecordExplanationRow } from '../../src/db/schema/record-explanations.js';

export class FakeRecordExplanationsRepository implements RecordExplanationsRepo {
  rows: RecordExplanationRow[] = [];

  async findByRecord(recordId: string): Promise<RecordExplanationRow | undefined> {
    return this.rows.find((r) => r.recordId === recordId);
  }

  async save(row: NewRecordExplanation): Promise<RecordExplanationRow> {
    const existing = await this.findByRecord(row.recordId);
    if (existing) return existing;
    const saved: RecordExplanationRow = {
      recordId: row.recordId,
      text: row.text,
      model: row.model,
      createdAt: row.createdAt ?? new Date(),
    };
    this.rows.push(saved);
    return saved;
  }
}
