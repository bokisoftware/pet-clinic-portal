export const USER_ROLES = ['owner', 'vet', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PET_SPECIES = ['dog', 'cat', 'rabbit', 'bird', 'reptile', 'other'] as const;
export type PetSpecies = (typeof PET_SPECIES)[number];

export const PET_SEXES = ['male', 'female', 'unknown'] as const;
export type PetSex = (typeof PET_SEXES)[number];

export const APPOINTMENT_STATUSES = ['requested', 'confirmed', 'completed', 'cancelled', 'no_show'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const URGENCIES = ['routine', 'soon', 'urgent'] as const;
export type Urgency = (typeof URGENCIES)[number];

export const RECORD_KINDS = [
  'weight',
  'vaccination',
  'medication',
  'visit',
  'note',
  'lab',
  'imaging',
  'procedure',
  'allergy',
] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export const LAB_FLAGS = ['low', 'normal', 'high'] as const;
export type LabFlag = (typeof LAB_FLAGS)[number];

export const IMAGING_MODALITIES = ['xray', 'ultrasound', 'ct', 'mri', 'other'] as const;
export type ImagingModality = (typeof IMAGING_MODALITIES)[number];

export const ALLERGY_SEVERITIES = ['mild', 'moderate', 'severe'] as const;
export type AllergySeverity = (typeof ALLERGY_SEVERITIES)[number];

export const NOTE_FORMATS = ['prose', 'soap'] as const;
export type NoteFormat = (typeof NOTE_FORMATS)[number];

export const NOTIFICATION_KINDS = [
  'appointment.requested',
  'appointment.confirmed',
  'appointment.cancelled',
  'appointment.completed',
  'appointment.reminder',
  'vaccination.due',
  'record.created',
  'invoice.issued',
  'insight.weight_anomaly',
  'insight.no_show_risk',
  'message.received',
  'campaign.message',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const CONVERSATION_STATUSES = ['open', 'closed'] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

export const TRIAGE_ACTIONS = ['reply', 'book', 'call'] as const;
export type TriageAction = (typeof TRIAGE_ACTIONS)[number];

export const ASSISTANT_MESSAGE_ROLES = ['user', 'assistant'] as const;
export type AssistantMessageRole = (typeof ASSISTANT_MESSAGE_ROLES)[number];

export const TONES = ['good', 'watch', 'bad'] as const;
export type Tone = (typeof TONES)[number];

export const DATE_ORDERS = ['dmy', 'mdy', 'ymd'] as const;
export type DateOrder = (typeof DATE_ORDERS)[number];

export const HOUR_CYCLES = ['h12', 'h23'] as const;
export type HourCycle = (typeof HOUR_CYCLES)[number];

export const TUTORIAL_STATES = ['finished', 'skipped'] as const;
export type TutorialState = (typeof TUTORIAL_STATES)[number];

export function inOrder<V extends string>(all: readonly V[]) {
  return <const T extends readonly V[]>(
    order: T & ([Exclude<V, T[number]>] extends [never] ? unknown : { missing: Exclude<V, T[number]> }),
  ): T => {
    if (new Set(order).size !== all.length)
      throw new Error(`Expected each of ${all.join(', ')} exactly once`);
    return order;
  };
}
