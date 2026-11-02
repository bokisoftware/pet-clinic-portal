import type { RecordExplanationsRepo } from '../../src/domain/repositories/record-explanations.repository.js';
import type {
  NewRecordExplanation,
  RecordExplanationRow,
} from '../../src/domain/schema/record-explanations.js';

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
