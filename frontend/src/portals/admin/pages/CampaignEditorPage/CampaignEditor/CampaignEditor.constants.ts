import { audienceKey } from '../CampaignEditorPage.helpers';

export const AUDIENCE_SYNC_MS = 500;

export const EVERYONE_KEY = audienceKey({});

export const AUDIENCE_FIELDS = [
  'species',
  'vaccinationDue',
  'noVisitForMonths',
  'upcomingAppointment',
  'ownerUserIds',
];
