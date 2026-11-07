import './CampaignsPage.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { Link as RouterLink, useSearchParams } from 'react-router';
import type { CampaignResponse, CampaignStatus } from '../../../../api/generated';
import { formatDate } from '../../../../lib/format';
import { useAuth } from '../../../../auth/useAuth';
import { DataTable } from '../../../../components/ui/DataTable';
import type { Column } from '../../../../components/ui/DataTable/DataTable.types';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { StatusDot } from '../../../../components/ui/StatusDot';
import {
  CAMPAIGN_STATUSES,
  campaignErrorMessage,
  campaignsBase,
  campaignStatusLabel,
  campaignStatusTone,
  isEditable,
} from '../../../../lib/campaigns';
import { toShortId, toUuid } from '../../../../lib/ids';
import { FilterMenu } from '../../components/FilterMenu';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import {
  listAllClinicsOptions,
  listCampaignsOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { when, rates, rateText } from './CampaignsPage.helpers';

export function CampaignsPage() {
  const { user } = useAuth();
  const admin = user?.role === 'admin';
  const base = campaignsBase(user);
  const [params] = useSearchParams();
  const clinics = useQuery({ ...listAllClinicsOptions(), enabled: admin });
  const clinicParam = params.get('clinic');
  const statusParam = params.get('status');
  const status: CampaignStatus | undefined = CAMPAIGN_STATUSES.find((candidate) => candidate === statusParam);
  const realClinics = (clinics.data ?? []).filter((clinic) => !clinic.demoSandbox);
  const realIds = new Set(realClinics.map((clinic) => clinic.id));
  const clinicId = admin && clinicParam ? toUuid(clinicParam) : undefined;
  const campaigns = useQuery({
    ...listCampaignsOptions({ query: { ...(clinicId ? { clinicId } : {}), ...(status ? { status } : {}) } }),
    enabled: !admin || clinics.isSuccess,
    placeholderData: keepPreviousData,
    select: (page) => page.items,
  });
  const rows = (campaigns.data ?? []).filter((campaign) => !admin || realIds.has(campaign.clinicId));
  const href = (campaign: CampaignResponse) =>
    isEditable(campaign) ? `${base}/${toShortId(campaign.id)}/edit` : `${base}/${toShortId(campaign.id)}`;
  const newHref = clinicParam ? `${base}/new?clinic=${clinicParam}` : `${base}/new`;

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
      {(campaigns.isPending || (admin && clinics.isPending)) && <LoadingState label="Loading campaigns" />}
      {(campaigns.isError || clinics.isError) && (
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
          searchPlaceholder="Search campaigns"
          defaultSort={{ key: 'date', direction: 'desc' }}
          emptyMessage={status || clinicId ? 'No campaigns match' : 'No campaigns yet'}
          testId="campaigns-table"
          rowTestId="campaign-row"
          toolbar={
            <Stack direction="row" className="filters">
              {admin && (
                <FilterMenu
                  param="clinic"
                  label="Clinic"
                  allLabel="All clinics"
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
                {[
                  admin ? campaign.clinicName : null,
                  formatDate(when(campaign)),
                  `${campaign.summary.recipients} recipients`,
                  rates(campaign).delivered > 0
                    ? `${rateText(campaign, 'opened')} opened · ${rateText(campaign, 'clicked')} clicked`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Typography>
            </Stack>
          )}
        />
      )}
    </Stack>
  );
}
