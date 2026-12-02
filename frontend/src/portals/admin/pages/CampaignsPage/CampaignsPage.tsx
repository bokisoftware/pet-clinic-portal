import './CampaignsPage.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { Link as RouterLink } from 'react-router';
import type { CampaignResponse } from '../../../../api/generated';
import { formatDate } from '../../../../utils/format';
import { DataTable } from '../../../../components/ui/DataTable';
import type { Column } from '../../../../components/ui/DataTable/DataTable';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { StatusDot } from '../../../../components/ui/StatusDot';
import {
  CAMPAIGN_STATUSES,
  campaignErrorMessage,
  campaignStatusLabel,
  campaignStatusTone,
} from '../../../../utils/campaigns';
import { toShortId } from '../../../../utils/ids';
import { FilterMenu } from '../../components/FilterMenu';
import { useCampaignList } from './CampaignsPage.hooks';
import { ratio, formatRate } from '../../../../utils/campaigns';

function when(campaign: CampaignResponse): string {
  return campaign.sentAt ?? campaign.scheduledAt ?? campaign.updatedAt;
}

function rates(campaign: CampaignResponse): Rates {
  const people = campaign.summary.people;
  const recipients = people.recipients;
  return {
    delivered: people.delivered,
    opened: ratio(people.opened, recipients),
    clicked: ratio(people.clicked, recipients),
  };
}

function rateText(campaign: CampaignResponse, key: RateName): string {
  const shares = rates(campaign);
  return shares.delivered > 0 ? formatRate(shares[key]) : '–';
}

function cardLine(campaign: CampaignResponse, admin: boolean): string {
  const engagement =
    rates(campaign).delivered > 0
      ? `${rateText(campaign, 'opened')} opened · ${rateText(campaign, 'clicked')} clicked`
      : null;
  return [
    admin ? campaign.clinicName : null,
    formatDate(when(campaign)),
    `${campaign.summary.recipients} recipients`,
    engagement,
  ]
    .filter(Boolean)
    .join(' · ');
}

export type Rates = { opened: number; clicked: number; delivered: number };

type RateName = 'opened' | 'clicked';

export function CampaignsPage() {
  const { admin, campaigns, rows, realClinics, demoClinic, loading, failed, filtered, href, newHref } =
    useCampaignList();

  const columns: Column<CampaignResponse>[] = [
    {
      key: 'name',
      header: 'Campaign',
      render: (campaign) => (
        <Typography variant="body2" className="name">
          {campaign.name}
        </Typography>
      ),
      sortValue: (campaign) => campaign.name,
    },
    ...(admin
      ? [
          {
            key: 'clinic',
            header: 'Clinic',
            render: (campaign: CampaignResponse) => campaign.clinicName ?? '',
            sortValue: (campaign: CampaignResponse) => campaign.clinicName ?? '',
            hideOnNarrow: true,
          },
        ]
      : []),
    {
      key: 'status',
      header: 'Status',
      render: (campaign) => (
        <StatusDot
          label={campaignStatusLabel(campaign.status)}
          tone={campaignStatusTone(campaign.status)}
          testId="campaign-status"
        />
      ),
      sortValue: (campaign) => campaign.status,
    },
    {
      key: 'date',
      header: 'Date',
      render: (campaign) => formatDate(when(campaign)),
      sortValue: (campaign) => when(campaign),
    },
    {
      key: 'recipients',
      header: 'Recipients',
      align: 'right',
      render: (campaign) => campaign.summary.recipients,
      sortValue: (campaign) => campaign.summary.recipients,
    },
    {
      key: 'opened',
      header: 'Opened',
      align: 'right',
      render: (campaign) => rateText(campaign, 'opened'),
      sortValue: (campaign) => rates(campaign).opened,
    },
    {
      key: 'clicked',
      header: 'Clicked',
      align: 'right',
      render: (campaign) => rateText(campaign, 'clicked'),
      sortValue: (campaign) => rates(campaign).clicked,
    },
  ];

  return (
    <Stack component="section" className="campaigns-page" data-testid="campaigns-page">
      <PageHeader
        title="Campaigns"
        actions={
          <Button
            variant="contained"
            component={RouterLink}
            to={newHref}
            startIcon={<AddIcon />}
            data-testid="new-campaign-button"
          >
            New campaign
          </Button>
        }
      />
      {loading && <LoadingState label="Loading campaigns" />}
      {failed && (
        <ErrorState
          message={campaignErrorMessage(campaigns.error, 'Campaigns could not be loaded.')}
          onRetry={() => void campaigns.refetch()}
        />
      )}
      {campaigns.data && (
        <DataTable
          rows={rows}
          columns={columns}
          getRowId={(campaign) => campaign.id}
          rowHref={href}
          searchText={(campaign) => `${campaign.name} ${campaign.subject} ${campaign.clinicName ?? ''}`}
          defaultSort={{ key: 'date', direction: 'desc' }}
          emptyMessage={filtered ? 'No campaigns match' : 'No campaigns yet'}
          testId="campaigns-table"
          rowTestId="campaign-row"
          toolbar={
            <Stack direction="row" className="filters">
              {admin && (
                <FilterMenu
                  param="clinic"
                  label="Clinic"
                  allLabel="All clinics"
                  fixed={demoClinic !== null}
                  options={realClinics.map((clinic) => ({
                    value: toShortId(clinic.id),
                    label: clinic.name,
                  }))}
                  testId="campaigns-clinic-filter"
                />
              )}
              <FilterMenu
                param="status"
                label="Status"
                allLabel="Every status"
                options={CAMPAIGN_STATUSES.map((choice) => ({
                  value: choice,
                  label: campaignStatusLabel(choice),
                }))}
                testId="campaigns-status-filter"
              />
            </Stack>
          }
          phoneCard={(campaign) => (
            <Stack className="campaign-card">
              <Stack direction="row" className="line">
                <Typography className="name">{campaign.name}</Typography>
                <StatusDot
                  label={campaignStatusLabel(campaign.status)}
                  tone={campaignStatusTone(campaign.status)}
                />
              </Stack>
              <Typography variant="body2" className="muted">
                {cardLine(campaign, admin)}
              </Typography>
            </Stack>
          )}
        />
      )}
    </Stack>
  );
}
