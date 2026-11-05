import type { Appointment, VisitData } from '../../../../../api/generated';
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

export function visitData(draft: Draft): VisitData {
  const data: VisitData = {
    diagnosis: draft.diagnosis.trim(),
    medications: draft.medications.map((m) =>
      m.durationDays
        ? { name: m.name.trim(), dosage: m.dosage.trim(), durationDays: Number(m.durationDays) }
        : { name: m.name.trim(), dosage: m.dosage.trim() },
    ),
  };
  if (draft.followUpAt) data.followUpAt = draft.followUpAt;
  return data;
}

export function occurredAt(appointment: Appointment): string {
  return new Date(Math.min(Date.now(), Date.parse(appointment.startsAt))).toISOString();
}
