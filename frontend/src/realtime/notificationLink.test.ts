import { describe, expect, it } from 'vitest';
import type { Me, Notification } from '../api/generated/portal';
import { notificationLink } from './notificationLink';

const owner: Me = {
  id: 'u1',
  email: 'o@x',
  role: 'owner',
  roles: ['owner'],
  displayName: 'Mia',
  clinicId: 'c1',
  clinicSlug: 'north-paws',
  isManager: false,
  phone: null,
  preferences: { timeZone: null, dateOrder: null, hourCycle: null },
  demo: false,
};
const vet: Me = { ...owner, id: 'v1', role: 'vet' };
const admin: Me = { ...owner, id: 'a1', role: 'admin', clinicId: null, clinicSlug: null };

const n = (kind: Notification['kind'], data: Notification['data']): Notification => ({
  id: 'n1',
  clinicId: 'c1',
  recipientUserId: 'u1',
  kind,
  title: 't',
  body: 'b',
  data,
  readAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
});

describe('notificationLink', () => {
  it('sends vets to the appointment and owners to their appointments list', () => {
    expect(notificationLink(n('appointment.requested', { appointmentId: 'a1', petId: 'p1' }), vet)).toBe(
      '/clinic/appointments/a1',
    );
    expect(notificationLink(n('appointment.confirmed', { appointmentId: 'a1', petId: 'p1' }), owner)).toBe(
      '/portal/north-paws/appointments',
    );
  });

  it('sends record and vaccination notifications to the pet', () => {
    expect(notificationLink(n('vaccination.due', { petId: 'p1', recordId: 'r1' }), owner)).toBe(
      '/portal/north-paws/pets/p1',
    );
    expect(notificationLink(n('record.created', { petId: 'p1', recordId: 'r1' }), vet)).toBe(
      '/clinic/patients/p1',
    );
  });

  it('falls back to the home route', () => {
    expect(notificationLink(n('appointment.reminder', {}), owner)).toBe('/portal/north-paws/home');
    expect(notificationLink(n('appointment.requested', { appointmentId: 'a1' }), admin)).toBe(
      '/admin/clinics',
    );
  });

  it('opens the invoice for an owner and the appointment for a no-show warning', () => {
    expect(
      notificationLink(n('invoice.issued', { invoiceId: '00000000-0000-4000-8000-0000000000c1' }), owner),
    ).toMatch(/^\/portal\/north-paws\/invoices\//);
    expect(
      notificationLink(n('insight.no_show_risk', { appointmentId: '00000000-0000-4000-8000-0000000000a1' }), {
        ...owner,
        role: 'vet',
        roles: ['vet'],
      }),
    ).toMatch(/^\/clinic\/appointments\//);
  });

  it('opens the conversation in the messages or the inbox', () => {
    const id = '00000000-0000-4000-8000-0000000000d1';
    expect(notificationLink(n('message.received', { conversationId: id }), owner)).toMatch(
      /^\/portal\/north-paws\/messages\/[1-9A-Za-z]+$/,
    );
    expect(
      notificationLink(n('message.received', { conversationId: id }), {
        ...owner,
        role: 'vet',
        roles: ['vet'],
      }),
    ).toMatch(/^\/clinic\/inbox\/[1-9A-Za-z]+$/);
  });
});
