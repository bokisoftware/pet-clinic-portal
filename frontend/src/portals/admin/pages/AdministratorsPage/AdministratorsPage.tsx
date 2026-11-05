import './AdministratorsPage.css';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/PersonRemoveOutlined';
import type { Administrator } from '../../../../api/generated';
import { useAuth } from '../../../../auth/useAuth';
import { ConfirmDialog } from '../../../../components/ui/ConfirmDialog';
import { DataTable } from '../../../../components/ui/DataTable';
import type { Column } from '../../../../components/ui/DataTable/DataTable.types';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { FormSheet } from '../../../../components/ui/FormSheet';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { applyServerErrors } from '../../../../lib/saveBarForm';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  listAllClinicsOptions,
  addAdministratorMutation,
  listAdministratorsOptions,
  removeAdministratorMutation,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { bodyResolver } from '../../../../lib/bodyResolver';
import { zAddAdministratorBody } from '../../../../api/generated/zod.gen';
import type { GrantValues } from './AdministratorsPage.types';

export function AdministratorsPage() {
  const { user } = useAuth();
  const administrators = useQuery(listAdministratorsOptions());
  const clinics = useQuery(listAllClinicsOptions());
  const grant = useMutation(addAdministratorMutation());
  const revoke = useMutation(removeAdministratorMutation());
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Administrator | null>(null);
  const form = useForm<GrantValues>({
    defaultValues: { email: '' },
    resolver: bodyResolver(zAddAdministratorBody, (values) => ({ email: values.email.trim() })),
  });
  const rootError = form.formState.errors.root?.message;
  const clinicName = new Map((clinics.data ?? []).map((clinic) => [clinic.id, clinic.name]));

  function startAdding() {
    form.reset({ email: '' });
    grant.reset();
    setAdding(true);
  }

  function submit(values: GrantValues) {
    grant.mutate(
      { body: { email: values.email.trim() } },
      { onSuccess: () => setAdding(false), onError: (error) => applyServerErrors(form, error) },
    );
  }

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
            onClick={startAdding}
            data-testid="grant-admin-button"
          >
            Add administrator
          </Button>
        }
      />
      {administrators.isPending && <LoadingState label="Loading administrators" />}
      {administrators.isError && (
        <ErrorState
          message="Administrators could not be loaded."
          onRetry={() => void administrators.refetch()}
        />
      )}
      {administrators.isSuccess && (
        <DataTable
          rows={administrators.data}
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
      <FormSheet
        className="grant-admin-sheet"
        open={adding}
        onClose={() => setAdding(false)}
        maxWidth="xs"
        title="Add administrator"
        onSubmit={form.handleSubmit(submit)}
        submitLabel="Add"
        submitting={grant.isPending}
        submitTestId="save-admin-button"
        testId="grant-admin-sheet"
      >
        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              label="Vet's email"
              type="email"
              fullWidth
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              slotProps={{ htmlInput: { 'data-testid': 'admin-email-input' } }}
            />
          )}
        />
        {rootError && (
          <Alert severity="error" data-testid="grant-admin-error">
            {rootError}
          </Alert>
        )}
      </FormSheet>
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
