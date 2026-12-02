import { addHours, toZonedParts, zonedDateIso, zonedTimeHm } from '../common/time.js';

export type NotificationText = { title: string; body: string };

const DAYS: Record<string, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

export function formatWhen(at: Date, timeZone: string): string {
  const parts = toZonedParts(at, timeZone);
  return `${DAYS[parts.weekday] ?? parts.weekday} ${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
}

function formatDay(dateIso: string): string {
  const [year, month, day] = dateIso.split('-').map(Number);
  if (!year || !month || !day) return dateIso;
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date);
}

const RECORD_LABEL: Record<string, string> = {
  weight: 'Weight',
  vaccination: 'Vaccination',
  medication: 'Medication',
  visit: 'Visit',
  note: 'Note',
  lab: 'Lab result',
  imaging: 'Imaging',
  procedure: 'Procedure',
  allergy: 'Allergy',
};

export function recordCitationLabel(kind: string, occurredAt: Date, timeZone: string): string {
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone });
  return `${RECORD_LABEL[kind] ?? 'Record'}, ${day.format(occurredAt)}`;
}

export function relativeDay(startsAt: Date, now: Date, timeZone: string): string {
  const day = zonedDateIso(startsAt, timeZone);
  if (day === zonedDateIso(now, timeZone)) return 'today';
  if (day === zonedDateIso(addHours(now, 24), timeZone)) return 'tomorrow';
  return `on ${day}`;
}

export type VisitText = { petName: string; when: string; reason: string };

export function requestedText(visit: VisitText, ownerName: string): NotificationText {
  return {
    title: `New booking: ${visit.petName}, ${visit.when}`,
    body: `${ownerName} requested an appointment for ${visit.petName}: ${visit.reason}`,
  };
}

export function bookedForOwnerText(visit: VisitText, vetName: string): NotificationText {
  return {
    title: `Booked: ${visit.petName}, ${visit.when} with ${vetName}`,
    body: `The clinic booked an appointment for ${visit.petName}: ${visit.reason}`,
  };
}

export function bookedForVetText(visit: VisitText, ownerName: string): NotificationText {
  return {
    title: `Booked for you: ${visit.petName}, ${visit.when}`,
    body: `${ownerName}'s ${visit.petName}: ${visit.reason}`,
  };
}

export function confirmedText(petName: string, when: string, vetName: string): NotificationText {
  return {
    title: `Confirmed: ${petName}, ${when} with ${vetName}`,
    body: `Your appointment for ${petName} has been confirmed by ${vetName}.`,
  };
}

export function cancelledText(petName: string, when: string, reason: string | null): NotificationText {
  return {
    title: `Cancelled: ${petName}, ${when}`,
    body: reason ? `Reason: ${reason}` : `The appointment for ${petName} was cancelled.`,
  };
}

export function completedText(petName: string, vetName: string): NotificationText {
  return {
    title: `Visit summary for ${petName} is ready`,
    body: `${vetName} completed the visit for ${petName}.`,
  };
}

export function reminderText(petName: string, startsAt: Date, now: Date, timeZone: string): NotificationText {
  return {
    title: `Reminder: ${petName} ${relativeDay(startsAt, now, timeZone)} at ${zonedTimeHm(startsAt, timeZone)}`,
    body: `Your appointment for ${petName} is coming up. See you soon.`,
  };
}

export function vaccinationDueText(petName: string, vaccine: string, nextDueAt: string): NotificationText {
  return {
    title: `${petName}: ${vaccine} due on ${formatDay(nextDueAt)}`,
    body: `${petName}'s ${vaccine} vaccination is due soon. Book an appointment before then.`,
  };
}

const PREVIEW_CHARS = 140;

export function messagePreview(body: string): string {
  return body.length > PREVIEW_CHARS ? `${body.slice(0, PREVIEW_CHARS - 1)}…` : body;
}

export type MessageText = {
  fromOwner: boolean;
  ownerName: string;
  subject: string;
  clinicName: string | undefined;
  preview: string;
};

export function messageReceivedText(message: MessageText): NotificationText {
  return {
    title: message.fromOwner
      ? `${message.ownerName}: ${message.subject}`
      : `New message from ${message.clinicName ?? 'your clinic'}`,
    body: message.preview,
  };
}

export function movedText(petName: string, when: string): NotificationText {
  return { title: `Moved: ${petName}, ${when}`, body: `The appointment for ${petName} is now at ${when}.` };
}
