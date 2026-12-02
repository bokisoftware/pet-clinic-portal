import { createEvent, type DateArray } from 'ics';

export type CalendarVisit = {
  id: string;
  petName: string;
  reason: string;
  vetName: string;
  startsAt: string;
  endsAt: string;
  confirmed: boolean;
  clinicName?: string | undefined;
  address?: string | undefined;
};

function utcParts(iso: string): DateArray {
  const at = new Date(iso);
  return [at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate(), at.getUTCHours(), at.getUTCMinutes()];
}

function compact(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

function visitTitle(visit: CalendarVisit): string {
  return visit.clinicName
    ? `Vet visit: ${visit.petName}, ${visit.clinicName}`
    : `Vet visit: ${visit.petName}`;
}

function visitDetails(visit: CalendarVisit): string {
  return [visit.reason, visit.vetName].filter(Boolean).join('\n');
}

export function icsFile(visit: CalendarVisit): string | null {
  const { error, value } = createEvent({
    uid: `${visit.id}@petportal`,
    title: visitTitle(visit),
    description: visitDetails(visit),
    start: utcParts(visit.startsAt),
    startInputType: 'utc',
    end: utcParts(visit.endsAt),
    endInputType: 'utc',
    status: visit.confirmed ? 'CONFIRMED' : 'TENTATIVE',
    ...(visit.address ? { location: visit.address } : {}),
  });
  return error || !value ? null : value;
}

export function googleCalendarUrl(visit: CalendarVisit): string {
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: visitTitle(visit),
    dates: `${compact(visit.startsAt)}/${compact(visit.endsAt)}`,
    details: visitDetails(visit),
    location: visit.address ?? '',
  });
  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

export function outlookCalendarUrl(visit: CalendarVisit): string {
  const query = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: visitTitle(visit),
    startdt: visit.startsAt,
    enddt: visit.endsAt,
    body: visitDetails(visit),
    location: visit.address ?? '',
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${query.toString()}`;
}
