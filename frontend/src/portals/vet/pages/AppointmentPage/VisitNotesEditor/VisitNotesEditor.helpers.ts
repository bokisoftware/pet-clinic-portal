import type { Appointment, VisitData } from '../../../../../api/generated';
import type { Draft } from './VisitNotesEditor.types';

export function toDraft(visit: VisitData): Draft {
  return {
    diagnosis: visit.diagnosis,
    medications: visit.medications.map((medication) => ({
      name: medication.name,
      dosage: medication.dosage,
      durationDays: medication.durationDays === undefined ? '' : String(medication.durationDays),
    })),
    followUpAt: visit.followUpAt ?? '',
  };
}

export function visitData(draft: Draft): VisitData {
  const data: VisitData = {
    diagnosis: draft.diagnosis.trim(),
    medications: draft.medications.map((medication) =>
      medication.durationDays
        ? {
            name: medication.name.trim(),
            dosage: medication.dosage.trim(),
            durationDays: Number(medication.durationDays),
          }
        : { name: medication.name.trim(), dosage: medication.dosage.trim() },
    ),
  };
  if (draft.followUpAt) data.followUpAt = draft.followUpAt;
  return data;
}

export function occurredAt(appointment: Appointment): string {
  return new Date(Math.min(Date.now(), Date.parse(appointment.startsAt))).toISOString();
}

export function draftComplete(draft: Draft): boolean {
  return (
    draft.diagnosis.trim().length > 0 &&
    draft.medications.every(
      (medication) =>
        medication.name.trim() &&
        medication.dosage.trim() &&
        (!medication.durationDays || Number(medication.durationDays) >= 1),
    )
  );
}
