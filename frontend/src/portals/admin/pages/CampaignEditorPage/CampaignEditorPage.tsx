import './CampaignEditorPage.css';
import Stack from '@mui/material/Stack';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { getCampaignOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../auth/useAuth';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { campaignErrorMessage, campaignsBase } from '../../../../utils/campaigns';
import { toUuid } from '../../../../utils/ids';
import { CampaignEditor } from './CampaignEditor';
import '../../../../lib/zodMessages';
import { PetSpecies } from '../../../../api/generated';
import { SPECIES_PLURAL } from '../../../../utils/pets';
import { zCreateCampaignRequest } from '../../../../api/generated/zod.gen';

const { shape } = zCreateCampaignRequest;

export const SPECIES = Object.values(PetSpecies).map((value) => ({ value, label: SPECIES_PLURAL[value] }));

export const NO_VISIT_MONTHS = ['3', '6', '12', '24'];

export const TRI_STATES: readonly TriState[] = ['any', 'yes', 'no'];

export const FIELD_KEYS: readonly FieldKey[] = [
  'clinicId',
  'name',
  'audience',
  'channels',
  'subject',
  'body',
  'ctaLabel',
  'ctaUrl',
  'scheduledAt',
];

export const MAX_SCHEDULE_DAYS = 90;

export const MAX_LENGTH = {
  name: shape.name.unwrap().maxLength ?? undefined,
  subject: shape.subject.unwrap().maxLength ?? undefined,
  body: shape.body.unwrap().maxLength ?? undefined,
  ctaLabel: shape.ctaLabel.unwrap().maxLength ?? undefined,
  ctaUrl: shape.ctaUrl.unwrap().maxLength ?? undefined,
};

export const MAX_GOAL_LENGTH = 300;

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

export function CampaignEditorPage() {
  const { campaignId } = useParams();
  const id = campaignId === undefined ? undefined : toUuid(campaignId);
  const { user } = useAuth();
  const campaign = useQuery({ ...getCampaignOptions({ path: { id: id ?? '' } }), enabled: id !== undefined });

  if (id === undefined) return <CampaignEditor key="new" />;
  if (campaign.data) return <CampaignEditor key={campaign.data.id} campaign={campaign.data} />;
  return (
    <Stack className="campaign-editor-page" data-testid="campaign-editor-page">
      {campaign.isPending ? (
        <LoadingState label="Loading campaign" />
      ) : (
        <>
          <PageHeader
            back={{ to: campaignsBase(user), label: 'Campaigns', testId: 'back-to-campaigns' }}
            title="Campaign"
          />
          <ErrorState
            message={campaignErrorMessage(campaign.error, 'The campaign could not be loaded.')}
            onRetry={() => void campaign.refetch()}
          />
        </>
      )}
    </Stack>
  );
}
