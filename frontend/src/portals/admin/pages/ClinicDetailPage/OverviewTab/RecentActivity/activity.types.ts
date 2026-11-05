import { type AppointmentStatus, type ListAppointmentsData } from '../../../../../../api/generated';

export type StatusCount = { status: AppointmentStatus; count: number };

export type VetCount = { vetUserId: string; name: string; count: number };

export type DateRange = Required<Pick<NonNullable<ListAppointmentsData['query']>, 'from' | 'to'>>;
