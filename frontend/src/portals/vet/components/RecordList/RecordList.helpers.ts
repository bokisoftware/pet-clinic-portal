import type { PetRecord } from '../../../../api/generated';

export function yearOf(record: PetRecord): string {
  return String(new Date(record.occurredAt).getFullYear());
}
