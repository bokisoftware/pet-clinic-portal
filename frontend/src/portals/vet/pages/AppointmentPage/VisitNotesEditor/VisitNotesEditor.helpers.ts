import type { VisitData } from '../../../../../api/generated';
import type { Draft } from './VisitNotesEditor.types';

export function toDraft(d: VisitData): Draft {
  return {
    diagnosis: d.diagnosis,
    medications: d.medications.map((m) => ({
      name: m.name,
      dosage: m.dosage,
      durationDays: m.durationDays === undefined ? '' : String(m.durationDays),
    })),
    followUpAt: d.followUpAt ?? '',
  };
}
