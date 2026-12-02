import './CampaignDetailPage.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useParams } from 'react-router';
import { useAuth } from '../../../../auth/useAuth';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { StatusDot } from '../../../../components/ui/StatusDot';
import {
  campaignErrorMessage,
  campaignsBase,
  campaignStatusLabel,
  campaignStatusTone,
  isEditable,
} from '../../../../utils/campaigns';
import { toShortId, toUuid } from '../../../../utils/ids';
import { QueryView } from '../../../../components/ui/QueryView';
import { CampaignCharts } from './CampaignCharts';
import { useQuery } from '@tanstack/react-query';
import {
  getCampaignOptions,
  getCampaignStatsOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { whenLabel } from './CampaignDetailPage.helpers';
import type { BarSeries } from '../../components/BarChart/BarChart';

export const NOT_SENT = 'Numbers appear once the campaign is sent.';

const LIVE_STATS_MS = 15_000;

export type Funnel = { recipients: number; delivered: number; opened: number; clicked: number };

export type Timeline = { categories: string[]; titles: string[]; series: BarSeries[] };

export function CampaignDetailPage() {
  const { campaignId = '' } = useParams();
  const id = toUuid(campaignId);
  const { user } = useAuth();
  const admin = user?.role === 'admin';
  const base = campaignsBase(user);
  const campaign = useQuery({ ...getCampaignOptions({ path: { id: id ?? '' } }), enabled: id !== undefined });
  const live = campaign.data?.status === 'sending' || campaign.data?.status === 'sent';
  const stats = useQuery({
    ...getCampaignStatsOptions({ path: { id: id ?? '' } }),
    enabled: id !== undefined,
    refetchInterval: live ? LIVE_STATS_MS : false,
  });
  const current = campaign.data;

  if (campaign.isPending) {
    return (
      <Stack className="campaign-detail-page" data-testid="campaign-detail-page">
        <LoadingState label="Loading campaign" />
      </Stack>
    );
  }
  if (campaign.isError || !current) {
    return (
      <Stack className="campaign-detail-page" data-testid="campaign-detail-page">
        <PageHeader back={{ to: base, label: 'Campaigns', testId: 'back-to-campaigns' }} title="Campaign" />
        <ErrorState
          message={campaignErrorMessage(campaign.error, 'The campaign could not be loaded.')}
          onRetry={() => void campaign.refetch()}
        />
      </Stack>
    );
  }

  const when = whenLabel(current);

  return (
    <Stack component="section" className="campaign-detail-page" data-testid="campaign-detail-page">
      <PageHeader
        back={{ to: base, label: 'Campaigns', testId: 'back-to-campaigns' }}
        title={current.name}
        actions={
          isEditable(current) && (
            <Button
              variant="contained"
              component={RouterLink}
              to={`${base}/${toShortId(current.id)}/edit`}
              data-testid="edit-campaign-button"
            >
              Edit
            </Button>
          )
        }
      >
        <Stack direction="row" className="facts">
          <StatusDot
            label={campaignStatusLabel(current.status)}
            tone={campaignStatusTone(current.status)}
            testId="campaign-status"
          />
          <Typography variant="body2" className="muted">
            {[admin ? current.clinicName : null, when, current.subject].filter(Boolean).join(' · ')}
          </Typography>
        </Stack>
      </PageHeader>
      <QueryView
        query={stats}
        loading="Loading numbers"
        error={campaignErrorMessage(stats.error, 'The numbers could not be loaded.')}
      >
        {(loaded) => <CampaignCharts campaign={current} stats={loaded} />}
      </QueryView>
    </Stack>
  );
}
