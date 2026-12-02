import './ClinicsPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useSheet } from '../../../../hooks/useSheet';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router';
import type { AdminClinic } from '../../../../api/generated';
import { ClinicFormDialog } from '../../components/ClinicFormDialog';
import { DataTable } from '../../../../components/ui/DataTable';
import type { Column } from '../../../../components/ui/DataTable/DataTable';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { TabBar } from '../../../../components/ui/TabBar';
import { useTab } from '../../../../components/ui/TabBar/TabBar';
import { FilterMenu } from '../../components/FilterMenu';
import { useQuery, useQueries } from '@tanstack/react-query';
import {
  listAllClinicsOptions,
  listClinicTeamOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { activeStatus } from '../../../../utils/status';
import { adminPath } from '../../../../app/paths';

import { useDemoClinic } from '../../scope';
import type { Clinic } from '../../../../api/generated';
import type { TabItem } from '../../../../components/ui/TabBar/TabBar';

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

function clinicHref(clinic: Clinic): string {
  return adminPath.clinic(clinic.id);
}

export type View = 'clinics' | 'demo';

export function ClinicsPage() {
  const clinics = useQuery(listAllClinicsOptions());
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const creating = useSheet();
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
  const demoClinic = useDemoClinic();
  const rows = (clinics.data ?? []).filter(
    (clinic) =>
      (demoClinic !== null || clinic.demoSandbox === demo) &&
      (!status || (status === 'active') === clinic.isActive),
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
      key: 'vets',
      header: 'Vets',
      align: 'right',
      sortValue: (clinic) => vetCounts.get(clinic.id) ?? -1,
      render: (clinic) => vetCounts.get(clinic.id) ?? '–',
    },
    {
      key: 'status',
      hideWhenSame: true,
      header: 'Status',
      sortValue: (clinic) => (clinic.isActive ? 0 : 1),
      render: (clinic) => <StatusDot {...activeStatus(clinic.isActive)} testId="clinic-status" />,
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
            onClick={creating.show}
            data-testid="create-clinic-button"
          >
            New clinic
          </Button>
        }
      >
        {demoClinic === null && <TabBar tabs={tabs} param="view" label="Clinic lists" />}
      </PageHeader>
      {clinics.isSuccess && demo && demoClinic === null && (
        <Typography variant="body2" className="muted demo-note" data-testid="demo-clinics-note">
          Clinics assigned to demo visitors, one per session. They are reset every night and excluded from the
          overview, analytics and campaigns.
        </Typography>
      )}
      <QueryView query={clinics} loading="Loading clinics" error="Clinics could not be loaded.">
        {() => (
          <DataTable
            rows={rows}
            columns={columns}
            getRowId={(clinic) => clinic.id}
            rowHref={clinicHref}
            searchText={(clinic) => `${clinic.name} ${clinic.slug} ${clinic.address}`}
            toolbar={
              (status !== null || new Set(rows.map((clinic) => clinic.isActive)).size > 1) && (
                <FilterMenu param="status" label="Status" options={STATUS_OPTIONS} testId="status-filter" />
              )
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
                  <StatusDot {...activeStatus(clinic.isActive)} testId="clinic-status" />
                </Stack>
                <Typography variant="body2" className="muted">
                  /portal/{clinic.slug} · {clinic.timezone}
                </Typography>
              </Stack>
            )}
          />
        )}
      </QueryView>
      <ClinicFormDialog
        key={creating.key}
        open={creating.open}
        onClose={creating.hide}
        onCreated={(created) => void navigate(adminPath.clinic(created.id), { replace: true })}
      />
    </section>
  );
}
