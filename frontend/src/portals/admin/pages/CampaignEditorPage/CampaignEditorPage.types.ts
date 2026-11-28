export type TriState = 'any' | 'yes' | 'no';

export type CampaignFormValues = {
  clinicId: string;
  name: string;
  species: string[];
  vaccinationDue: TriState;
  noVisitForMonths: string;
  upcomingAppointment: TriState;
  ownerUserIds: string[];
  inApp: boolean;
  email: boolean;
  subject: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
};

export type FieldKey =
  'clinicId' | 'name' | 'audience' | 'channels' | 'subject' | 'body' | 'ctaLabel' | 'ctaUrl' | 'scheduledAt';

export type FieldErrors = Partial<Record<FieldKey, string>>;

export type AudienceValues = Pick<
  CampaignFormValues,
  'species' | 'vaccinationDue' | 'noVisitForMonths' | 'upcomingAppointment' | 'ownerUserIds'
>;

export type ScheduleBounds = { min: string; max: string };
