import './PatientsTab.css';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useSearchParams } from 'react-router';
import { DataTable } from '../../../../../components/DataTable';
import type { Column } from '../../../../../components/DataTable/DataTable';
import { ErrorState } from '../../../../../components/ErrorState';
import { LoadingState } from '../../../../../components/LoadingState';
import { StatusDot } from '../../../../../components/StatusDot';
import { FilterMenu } from '../../../components/FilterMenu';
import { useQuery } from '@tanstack/react-query';
import { listPatientsOptions } from '../../../../../api/generated/portal/@tanstack/react-query.gen';
import { type Patient } from '../../../../../api/generated/portal';

type PatientRow = Patient;

const SPECIES_OPTIONS = [
  { value: 'dog', label: 'Dog' },
  { value: 'cat', label: 'Cat' },
  { value: 'rabbit', label: 'Rabbit' },
  { value: 'bird', label: 'Bird' },
  { value: 'reptile', label: 'Reptile' },
  { value: 'other', label: 'Other' },
];

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
];

function speciesLabel(species: string): string {
  return SPECIES_OPTIONS.find((option) => option.value === species)?.label ?? species;
}

function PetStatus({ row }: { row: PatientRow }) {
  return row.pet.archivedAt ? (
    <StatusDot label="archived" tone="neutral" />
  ) : (
    <StatusDot label="active" tone="success" />
  );
}

const COLUMNS: Column<PatientRow>[] = [
  {
    key: 'pet',
    header: 'Pet',
    sortValue: (row) => row.pet.name,
    render: (row) => (
      <Typography component="span" variant="body2" className="pet-name">
        {row.pet.name}
      </Typography>
    ),
  },
  {
    key: 'species',
    header: 'Species',
    sortValue: (row) => row.pet.species,
    render: (row) => (
      <Typography component="span" variant="body2">
        {speciesLabel(row.pet.species)}
        {row.pet.breed && (
          <Typography component="span" variant="body2" className="muted">
            {' '}
            · {row.pet.breed}
          </Typography>
        )}
      </Typography>
    ),
  },
  {
    key: 'owner',
    header: 'Owner',
    sortValue: (row) => row.owner.displayName,
    render: (row) => row.owner.displayName,
  },
  { key: 'email', header: 'Email', hideOnNarrow: true, render: (row) => row.owner.email },
  { key: 'phone', header: 'Phone', hideOnNarrow: true, render: (row) => row.owner.phone },
  {
    key: 'status',
    header: 'Status',
    sortValue: (row) => (row.pet.archivedAt ? 1 : 0),
    render: (row) => <PetStatus row={row} />,
  },
];

type Props = { clinicId: string };

export function PatientsTab({ clinicId }: Props) {
  const patients = useQuery(listPatientsOptions({ query: { clinicId, includeArchived: true } }));
  const [params] = useSearchParams();
  const species = params.get('species');
  const status = params.get('petStatus');
  const rows = (patients.data ?? []).filter(
    (row) =>
      (!species || row.pet.species === species) &&
      (!status || (status === 'archived') === Boolean(row.pet.archivedAt)),
  );

  return (
    <Stack className="patients-tab" data-testid="patients-table">
      {patients.isPending && <LoadingState label="Loading patients" />}
      {patients.isError && (
        <ErrorState message="Patients could not be loaded." onRetry={() => void patients.refetch()} />
      )}
      {patients.isSuccess && (
        <DataTable
          rows={rows}
          columns={COLUMNS}
          getRowId={(row) => row.pet.id}
          searchText={(row) =>
            `${row.pet.name} ${row.pet.breed ?? ''} ${row.pet.microchip ?? ''} ${row.owner.displayName} ${row.owner.email} ${row.owner.phone}`
          }
          searchPlaceholder="Search pet, owner or microchip"
          toolbar={
            <>
              <FilterMenu param="species" label="Species" options={SPECIES_OPTIONS} testId="species-filter" />
              <FilterMenu
                param="petStatus"
                label="Status"
                options={STATUS_OPTIONS}
                testId="pet-status-filter"
              />
            </>
          }
          defaultSort={{ key: 'pet', direction: 'asc' }}
          emptyMessage={patients.data.length === 0 ? 'No patients yet.' : 'No patients match.'}
          testId="patients"
          rowTestId="patient-item"
          phoneCard={(row) => (
            <Stack className="patient-card">
              <Stack direction="row" className="card-head">
                <Typography className="card-title">{row.pet.name}</Typography>
                <PetStatus row={row} />
              </Stack>
              <Typography variant="body2" className="muted">
                {speciesLabel(row.pet.species)} · {row.owner.displayName}
              </Typography>
            </Stack>
          )}
        />
      )}
    </Stack>
  );
}
