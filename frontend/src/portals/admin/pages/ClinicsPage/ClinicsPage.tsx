import './ClinicsPage.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router';
import type { AdminClinic, Clinic } from '../../../../api/generated/portal';
import { ClinicFormDialog } from '../../../../components/ClinicFormDialog';
import { DataTable } from '../../../../components/DataTable';
import type { Column } from '../../../../components/DataTable/DataTable.types';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { StatusDot } from '../../../../components/StatusDot';
import { TabBar, useTab } from '../../../../components/TabBar/TabBar';
import type { TabItem } from '../../../../components/TabBar/TabBar.types';
import { toShortId } from '../../../../lib/ids';
import { FilterMenu } from '../../components/FilterMenu';
import { useQuery, useMutation, useQueries } from '@tanstack/react-query';
import {
  listAllClinicsOptions,
  createClinicMutation,
  listClinicTeamOptions,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';
import type { View } from './ClinicsPage.types';

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

function tabsFor(clinics: AdminClinic[] | undefined): TabItem<View>[] {
  const demo = clinics?.filter((clinic) => clinic.demoSandbox).length;
  const real = clinics === undefined || demo === undefined ? undefined : clinics.length - demo;
  return [
    { value: 'clinics', label: real === undefined ? 'Clinics' : `Clinics (${real})`, testId: 'clinics-tab' },
    {
      value: 'demo',
      label: demo === undefined ? 'Demo clinics' : `Demo clinics (${demo})`,
      testId: 'demo-clinics-tab',
    },
  ];
}

function hasId(value: unknown): value is { id: string } {
  return typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string';
}

function clinicHref(clinic: Clinic): string {
  return `/admin/clinics/${toShortId(clinic.id)}`;
}

function ClinicStatus({ clinic }: { clinic: Clinic }) {
  return (
    <StatusDot
      label={clinic.isActive ? 'active' : 'inactive'}
      tone={clinic.isActive ? 'success' : 'neutral'}
      testId="clinic-status"
    />
  );
}

export function ClinicsPage() {
  const clinics = useQuery(listAllClinicsOptions());
  const create = useMutation(createClinicMutation());
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const clinicIds = (clinics.data ?? []).map((clinic) => clinic.id);
  const vetCounts = useQueries({
    queries: clinicIds.map((id) => listClinicTeamOptions({ path: { id } })),
    combine: (results) => {
      const counts = new Map<string, number>();
      results.forEach((result, index) => {
        const id = clinicIds[index];
        if (id && result.data) counts.set(id, result.data.filter((member) => member.isActive).length);
      });
      return counts;
    },
  });
  const tabs = tabsFor(clinics.data);
  const view = useTab(tabs, 'view');
  const demo = view === 'demo';
  const status = params.get('status');
  const rows = (clinics.data ?? []).filter(
    (clinic) => clinic.demoSandbox === demo && (!status || (status === 'active') === clinic.isActive),
  );

  const columns: Column<AdminClinic>[] = [
    {
      key: 'name',
      header: 'Name',
      sortValue: (clinic) => clinic.name,
      render: (clinic) => (
        <Stack direction="row" className="name-cell">
          <Link
            component={RouterLink}
            to={clinicHref(clinic)}
            className="name-link"
            onClick={(event) => event.stopPropagation()}
            data-testid="clinic-link"
            data-slug={clinic.slug}
          >
            {clinic.name}
          </Link>
        </Stack>
      ),
    },
    {
      key: 'portal',
      header: 'Portal',
      sortValue: (clinic) => clinic.slug,
      render: (clinic) => (
        <Typography component="span" variant="body2" className="muted">
          /portal/{clinic.slug}
        </Typography>
      ),
    },
    {
      key: 'timezone',
      header: 'Time zone',
      sortValue: (clinic) => clinic.timezone,
      hideOnNarrow: true,
      render: (clinic) => clinic.timezone,
    },
    {
      key: 'vets',
      header: 'Vets',
      align: 'right',
      sortValue: (clinic) => vetCounts.get(clinic.id) ?? -1,
      render: (clinic) => vetCounts.get(clinic.id) ?? '–',
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (clinic) => (clinic.isActive ? 0 : 1),
      render: (clinic) => <ClinicStatus clinic={clinic} />,
    },
  ];

  return (
    <section className="clinics-page" data-testid="clinics-page">
      <PageHeader
        title="Clinics"
        actions={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreating(true)}
            data-testid="create-clinic-button"
          >
            New clinic
          </Button>
        }
      >
        <TabBar tabs={tabs} param="view" label="Clinic lists" />
      </PageHeader>
      {clinics.isSuccess && demo && (
        <Typography variant="body2" className="muted demo-note" data-testid="demo-clinics-note">
          The sandboxes behind Try the demo. Each visitor gets one; they are rebuilt every night and left out
          of the overview, analytics and campaigns.
        </Typography>
      )}
      {clinics.isPending && <LoadingState label="Loading clinics" />}
      {clinics.isError && (
        <ErrorState message="Clinics could not be loaded." onRetry={() => void clinics.refetch()} />
      )}
      {clinics.isSuccess && (
        <DataTable
          rows={rows}
          columns={columns}
          getRowId={(clinic) => clinic.id}
          rowHref={clinicHref}
          searchText={(clinic) => `${clinic.name} ${clinic.slug} ${clinic.address}`}
          searchPlaceholder="Search clinics"
          toolbar={
            <FilterMenu param="status" label="Status" options={STATUS_OPTIONS} testId="status-filter" />
          }
          defaultSort={{ key: 'name', direction: 'asc' }}
          emptyMessage={demo ? 'No demo clinics match.' : 'No clinics match.'}
          testId="clinics-table"
          rowTestId="clinic-item"
          phoneCard={(clinic) => (
            <Stack className="clinic-card">
              <Stack direction="row" className="card-head">
                <Typography className="card-title" data-testid="clinic-link" data-slug={clinic.slug}>
                  {clinic.name}
                </Typography>
                <ClinicStatus clinic={clinic} />
              </Stack>
              <Typography variant="body2" className="muted">
                /portal/{clinic.slug} · {clinic.timezone}
              </Typography>
            </Stack>
          )}
        />
      )}
      <ClinicFormDialog
        open={creating}
        onClose={() => setCreating(false)}
        onSubmit={async (body) => {
          const created = await create.mutateAsync({ body });
          if (hasId(created)) void navigate(`/admin/clinics/${toShortId(created.id)}`, { replace: true });
        }}
      />
    </section>
  );
}
