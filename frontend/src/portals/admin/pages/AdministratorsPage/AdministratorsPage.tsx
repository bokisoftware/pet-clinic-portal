import './AdministratorsPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useState } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/PersonRemoveOutlined';
import type { Administrator } from '../../../../api/generated';
import { useAuth } from '../../../../auth/useAuth';
import { ConfirmDialog } from '../../../../components/ui/ConfirmDialog';
import { DataTable } from '../../../../components/ui/DataTable';
import type { Column } from '../../../../components/ui/DataTable/DataTable.types';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { useSheet } from '../../../../lib/useSheet';
import { GrantAdminSheet } from './GrantAdminSheet';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  listAllClinicsOptions,
  listAdministratorsOptions,
  removeAdministratorMutation,
} from '../../../../api/generated/@tanstack/react-query.gen';

export function AdministratorsPage() {
  const { user } = useAuth();
  const administrators = useQuery(listAdministratorsOptions());
  const clinics = useQuery(listAllClinicsOptions());
  const revoke = useMutation(removeAdministratorMutation());
  const adding = useSheet();
  const [removing, setRemoving] = useState<Administrator | null>(null);
  const clinicName = new Map((clinics.data ?? []).map((clinic) => [clinic.id, clinic.name]));

  const removeButton = (row: Administrator) =>
    row.clinicId && row.id !== user?.id ? (
      <Tooltip title="Remove admin access">
        <IconButton
          aria-label={`Remove admin access from ${row.displayName}`}
          onClick={(event) => {
            event.stopPropagation();
            setRemoving(row);
          }}
          data-testid="revoke-admin-button"
        >
          <RemoveIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    ) : null;

  const columns: Column<Administrator>[] = [
    {
      key: 'name',
      header: 'Name',
      sortValue: (row) => row.displayName,
      render: (row) => (
        <Stack>
          <Typography variant="body2" className="name">
            {row.displayName}
          </Typography>
          <Typography variant="caption" className="muted">
            {row.email}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'clinic',
      header: 'Clinic',
      sortValue: (row) => (row.clinicId ? (clinicName.get(row.clinicId) ?? '') : ''),
      render: (row) => (row.clinicId ? (clinicName.get(row.clinicId) ?? '—') : '—'),
    },
    { key: 'actions', header: '', align: 'right', render: removeButton },
  ];

  function closeRemove() {
    setRemoving(null);
    revoke.reset();
  }

  return (
    <section className="administrators-page" data-testid="administrators-page">
      <PageHeader
        title="Administrators"
        actions={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={adding.show}
            data-testid="grant-admin-button"
          >
            <span className="label-full">Add administrator</span>
            <span className="label-short">Add</span>
          </Button>
        }
      />
      <QueryView
        query={administrators}
        loading="Loading administrators"
        error="Administrators could not be loaded."
      >
        {(loadedAdministrators) => (
          <DataTable
            rows={loadedAdministrators}
            columns={columns}
            getRowId={(row) => row.id}
            searchText={(row) => `${row.displayName} ${row.email}`}
            searchPlaceholder="Search administrators"
            defaultSort={{ key: 'name', direction: 'asc' }}
            emptyMessage="No administrators match"
            testId="administrators-table"
            rowTestId="administrator-item"
            phoneCard={(row) => (
              <Stack direction="row" className="administrator-card">
                <Stack className="who">
                  <Typography variant="body2" className="name">
                    {row.displayName}
                  </Typography>
                  <Typography variant="caption" className="muted">
                    {row.email}
                  </Typography>
                  <Typography variant="caption" className="muted">
                    {row.clinicId ? (clinicName.get(row.clinicId) ?? 'No clinic') : 'Platform'}
                  </Typography>
                </Stack>
                {removeButton(row)}
              </Stack>
            )}
          />
        )}
      </QueryView>
      <GrantAdminSheet key={adding.key} open={adding.open} onClose={adding.hide} />
      <ConfirmDialog
        open={removing !== null}
        title={`Remove admin access from ${removing?.displayName ?? ''}?`}
        confirmLabel="Remove"
        busy={revoke.isPending}
        error={revoke.error}
        onConfirm={() => {
          if (removing) revoke.mutate({ path: { id: removing.id } }, { onSuccess: closeRemove });
        }}
        onClose={closeRemove}
      />
    </section>
  );
}
