import { describe, expect, it } from 'vitest';
import type { Me, Notification } from '../api/generated';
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
  emailVerified: true,
};
const vet: Me = { ...owner, id: 'v1', role: 'vet' };
const admin: Me = { ...owner, id: 'a1', role: 'admin', clinicId: null, clinicSlug: null };

const base = {
  id: 'n1',
  clinicId: 'c1',
  recipientUserId: 'u1',
  title: 't',
  body: 'b',
  readAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const PET = '00000000-0000-4000-8000-0000000000b1';
const APPOINTMENT = '00000000-0000-4000-8000-0000000000a1';

describe('notificationLink', () => {
  it('sends vets to the appointment and owners to their appointments list', () => {
    const booked: Notification = {
      ...base,
      kind: 'appointment.requested',
      data: { appointmentId: APPOINTMENT, petId: PET },
    };
    expect(notificationLink(booked, vet)).toMatch(/^\/clinic\/appointments\/[1-9A-Za-z]+$/);
    expect(notificationLink(booked, owner)).toBe('/portal/north-paws/appointments');
  });

  it('sends record and vaccination notifications to the pet', () => {
    const due: Notification = { ...base, kind: 'vaccination.due', data: { petId: PET, recordId: 'r1' } };
    expect(notificationLink(due, owner)).toMatch(/^\/portal\/north-paws\/pets\/[1-9A-Za-z]+$/);
    expect(notificationLink({ ...due, kind: 'record.created' }, vet)).toMatch(
      /^\/clinic\/patients\/[1-9A-Za-z]+$/,
    );
  });

  it('opens the invoice for an owner and the patient for a vet', () => {
    const invoice: Notification = {
      ...base,
      kind: 'invoice.issued',
      data: { invoiceId: '00000000-0000-4000-8000-0000000000c1', petId: PET },
    };
    expect(notificationLink(invoice, owner)).toMatch(/^\/portal\/north-paws\/invoices\//);
    expect(notificationLink(invoice, vet)).toMatch(/^\/clinic\/patients\//);
  });

  it('opens the appointment for a no-show warning and the pet for a weight change', () => {
    const noShow: Notification = {
      ...base,
      kind: 'insight.no_show_risk',
      data: { appointmentId: APPOINTMENT },
    };
    expect(notificationLink(noShow, vet)).toMatch(/^\/clinic\/appointments\//);
    expect(notificationLink(noShow, owner)).toBe('/portal/north-paws/appointments');
    const weight: Notification = { ...base, kind: 'insight.weight_anomaly', data: { petId: PET } };
    expect(notificationLink(weight, vet)).toMatch(/^\/clinic\/patients\//);
  });

  it('opens the conversation in the messages or the inbox', () => {
    const message: Notification = {
      ...base,
      kind: 'message.received',
      data: { conversationId: '00000000-0000-4000-8000-0000000000d1' },
    };
    expect(notificationLink(message, owner)).toMatch(/^\/portal\/north-paws\/messages\/[1-9A-Za-z]+$/);
    expect(notificationLink(message, vet)).toMatch(/^\/clinic\/inbox\/[1-9A-Za-z]+$/);
  });

  it('sends campaign messages and every admin notification home', () => {
    const campaign: Notification = {
      ...base,
      kind: 'campaign.message',
      data: { deliveryId: 'd1', campaignId: 'c1', title: 't', body: 'b', link: null },
    };
    expect(notificationLink(campaign, owner)).toBe('/portal/north-paws/home');
    expect(notificationLink(campaign, vet)).toBe('/clinic/today');
    expect(notificationLink(campaign, admin)).toBe('/admin/clinics');
  });
});
