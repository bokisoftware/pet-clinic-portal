import { createRecord, type ExtractRecordsResponse } from '../../../../../api/generated';
import { errorMessage } from '../../../../../api/problems';
import { toCandidate } from '../../../lib/patientRecords';
import type { RecordCandidate } from '../../../lib/patientRecords.types';
import type { Extraction } from './RecordImportSheet.types';

export class ImportStopped extends Error {
  added: number;
  reason: unknown;

  constructor(added: number, reason: unknown) {
    super('The import stopped');
    this.added = added;
    this.reason = reason;
  }
}

export function extractionOf(result: ExtractRecordsResponse): Extraction {
  return {
    candidates: result.records.map(toCandidate),
    dropped: result.dropped,
    truncated: result.truncated,
  };
}

export function without(set: Set<number>, index: number): Set<number> {
  const next = new Set(set);
  next.delete(index);
  return next;
}

export async function addRecords(
  petId: string,
  candidates: RecordCandidate[],
  chosen: number[],
  onAdded: (index: number) => void,
): Promise<number> {
  let added = 0;
  for (const index of chosen) {
    const candidate = candidates[index];
    if (!candidate) continue;
    try {
      await createRecord({ path: { id: petId }, body: candidate.input });
    } catch (reason) {
      throw new ImportStopped(added, reason);
    }
    added += 1;
    onAdded(index);
  }
  return added;
}

export function importFailure(error: unknown): string {
  if (!(error instanceof ImportStopped)) return errorMessage(error, 'Saving failed.');
  const reason = errorMessage(error.reason, 'Saving failed.');
  return error.added > 0 ? `${error.added} added. The next one failed: ${reason}` : reason;
}

export function submitLabelOf(extracted: boolean, reading: boolean): string {
  if (extracted) return 'Add selected';
  return reading ? 'Reading' : 'Read document';
}

export function skippedText(dropped: number): string {
  return dropped === 1 ? '1 entry skipped' : `${dropped} entries skipped`;
}
