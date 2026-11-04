import './PatientsPage.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router';
import type { Patient, PetSpecies } from '../../../../api/generated/portal';
import type { Column } from '../../../../components/DataTable/DataTable';
import { DataTable } from '../../../../components/DataTable';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { PetAvatar } from '../../../../components/PetAvatar';
import { StatusDot } from '../../../../components/StatusDot';
import { toShortId } from '../../../../lib/ids';
import { describeAge } from '../../../../lib/pets';
import { PatientFormDialog } from '../../components/PatientFormDialog';
import { useQuery } from '@tanstack/react-query';
import { listPatientsOptions } from '../../../../api/generated/portal/@tanstack/react-query.gen';

const SPECIES: PetSpecies[] = ['dog', 'cat', 'rabbit', 'bird', 'reptile', 'other'];

function patientHref(row: Patient): string {
  return `/clinic/patients/${toShortId(row.pet.id)}`;
}

const columns: Column<Patient>[] = [
  {
    key: 'name',
    header: 'Patient',
    sortValue: (row) => row.pet.name,
    render: (row) => (
      <Stack direction="row" className="patient">
        <PetAvatar pet={row.pet} size="sm" />
        <Stack className="names">
          <Link
            component={RouterLink}
            to={patientHref(row)}
            className="name"
            onClick={(event) => event.stopPropagation()}
            data-testid="patient-link"
          >
            {row.pet.name}
          </Link>
          <Typography variant="caption" className="breed">
            {row.pet.breed ?? row.pet.species}
          </Typography>
        </Stack>
      </Stack>
    ),
  },
  {
    key: 'species',
    header: 'Species',
    sortValue: (row) => row.pet.species,
    render: (row) => row.pet.species,
  },
  {
    key: 'age',
    header: 'Age',
    hideOnNarrow: true,
    sortValue: (row) => row.pet.birthDate ?? '',
    render: (row) => describeAge(row.pet.birthDate) ?? '—',
  },
  {
    key: 'owner',
    header: 'Owner',
    sortValue: (row) => row.owner.displayName,
    render: (row) => (
      <Stack>
        <Typography variant="body2">{row.owner.displayName}</Typography>
        <Typography variant="caption" className="contact">
          {row.owner.phone}
        </Typography>
      </Stack>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    hideOnNarrow: true,
    sortValue: (row) => (row.pet.archivedAt ? 1 : 0),
    render: (row) =>
      row.pet.archivedAt ? (
        <StatusDot label="archived" tone="neutral" />
      ) : (
        <StatusDot label="active" tone="success" />
      ),
  },
];

export function PatientsPage() {
  const [params, setParams] = useSearchParams();
  const species = params.get('species') ?? '';
  const patients = useQuery(listPatientsOptions({ query: { includeArchived: false } }));
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const rows = (patients.data ?? []).filter((row) => !species || row.pet.species === species);

  function setSpecies(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set('species', value);
    else next.delete('species');
    next.delete('page');
    setParams(next, { replace: true });
  }

  return (
    <Stack className="patients-page" data-testid="patients-page">
      <PageHeader
        title="Patients"
        actions={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setAdding(true)}
            data-testid="add-patient-button"
          >
            Add patient
          </Button>
        }
      />
      <PatientFormDialog
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(patient) => void navigate(patientHref(patient))}
      />
      {patients.isPending && <LoadingState label="Loading patients" />}
      {patients.isError && (
        <ErrorState message="Patients could not be loaded." onRetry={() => void patients.refetch()} />
      )}
      {patients.data && (
        <DataTable
          rows={rows}
          columns={columns}
          getRowId={(row) => row.pet.id}
          rowHref={patientHref}
          searchText={(row) =>
            `${row.pet.name} ${row.pet.breed ?? ''} ${row.owner.displayName} ${row.owner.email} ${row.owner.phone} ${row.pet.microchip ?? ''}`
          }
          searchPlaceholder="Search by pet, owner, phone or microchip"
          searchTestId="patient-search-input"
          defaultSort={{ key: 'name', direction: 'asc' }}
          emptyMessage="No patients match"
          testId="patients-table"
          rowTestId="patient-item"
          toolbar={
            <TextField
              select
              size="small"
              hiddenLabel
              className="species-filter"
              value={species}
              onChange={(event) => setSpecies(event.target.value)}
              slotProps={{ select: { displayEmpty: true }, htmlInput: { 'aria-label': 'Species' } }}
            >
              <MenuItem value="">All species</MenuItem>
              {SPECIES.map((s) => (
                <MenuItem key={s} value={s}>
                  {s}
                </MenuItem>
              ))}
            </TextField>
          }
          phoneCard={(row) => (
            <Stack direction="row" className="patient-card">
              <PetAvatar pet={row.pet} size="sm" />
              <Stack className="names">
                <Typography variant="subtitle2" data-testid="patient-link">
                  {row.pet.name}
                </Typography>
                <Typography variant="caption" className="breed">
                  {row.pet.breed ?? row.pet.species} · {row.owner.displayName}
                </Typography>
              </Stack>
            </Stack>
          )}
        />
      )}
    </Stack>
  );
}
