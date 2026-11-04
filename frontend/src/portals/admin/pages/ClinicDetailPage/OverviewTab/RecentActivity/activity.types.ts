import type { AppointmentStatus } from '../../../../../../api/generated/portal';

export type StatusCount = { status: AppointmentStatus; count: number };

export type VetCount = { vetUserId: string; name: string; count: number };
