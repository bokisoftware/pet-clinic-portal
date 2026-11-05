import type { AudienceFilter } from '../../../../api/generated';
import type { PreviewRequest } from './CampaignEditorPage.test.types';

function flag(value: string | null): boolean | undefined {
  return value === null ? undefined : value === 'true';
}

export function previewRequestOf(params: URLSearchParams): PreviewRequest {
  const audience: AudienceFilter = {};
  const species = params.getAll('species');
  if (species.length > 0) audience.species = species;
  const vaccinationDue = flag(params.get('vaccinationDue'));
  if (vaccinationDue !== undefined) audience.vaccinationDue = vaccinationDue;
  const months = params.get('noVisitForMonths');
  if (months !== null) audience.noVisitForMonths = Number(months);
  const upcoming = flag(params.get('upcomingAppointment'));
  if (upcoming !== undefined) audience.upcomingAppointment = upcoming;
  return { clinicId: params.get('clinicId'), audience };
}
