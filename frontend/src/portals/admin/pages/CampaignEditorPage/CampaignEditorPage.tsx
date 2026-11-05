import './CampaignEditorPage.css';
import Stack from '@mui/material/Stack';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { getCampaignOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../auth/useAuth';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { campaignErrorMessage, campaignsBase } from '../../../../lib/campaigns';
import { toUuid } from '../../../../lib/ids';
import { CampaignEditor } from './CampaignEditor';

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
