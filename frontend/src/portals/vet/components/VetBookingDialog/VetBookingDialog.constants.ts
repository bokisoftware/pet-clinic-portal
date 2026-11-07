import { zCreateAppointmentBody } from '../../../../api/generated/zod.gen';

export const REASON_MAX_LENGTH = zCreateAppointmentBody.shape.reason.maxLength ?? undefined;
