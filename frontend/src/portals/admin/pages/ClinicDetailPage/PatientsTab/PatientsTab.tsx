import './PatientsTab.css';
import { QueryView } from '../../../../../components/ui/QueryView';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useSearchParams } from 'react-router';
import { DataTable } from '../../../../../components/ui/DataTable';
import type { Column } from '../../../../../components/ui/DataTable/DataTable';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { FilterMenu } from '../../../components/FilterMenu';
import { useQuery } from '@tanstack/react-query';
import { listPatientsOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { petStatus } from '../../../../../utils/status';
import { SPECIES_OPTIONS } from '../../../../../utils/pets';
import { speciesLabel } from '../../../../../utils/pets';
import type { Patient } from '../../../../../api/generated';

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
];

type PatientRow = Patient;

export type Props = { clinicId: string };

export function PatientsTab({ clinicId }: Props) {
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
    {
      key: 'status',
      hideWhenSame: true,
      header: 'Status',
      sortValue: (row) => (row.pet.archivedAt ? 1 : 0),
      render: (row) => <StatusDot {...petStatus(row.pet)} />,
    },
  ];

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
      <QueryView query={patients} loading="Loading patients" error="Patients could not be loaded.">
        {(loadedPatients) => (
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
                <FilterMenu
                  param="species"
                  label="Species"
                  options={SPECIES_OPTIONS}
                  testId="species-filter"
                />
                <FilterMenu
                  param="petStatus"
                  label="Status"
                  options={STATUS_OPTIONS}
                  testId="pet-status-filter"
                />
              </>
            }
            defaultSort={{ key: 'pet', direction: 'asc' }}
            emptyMessage={loadedPatients.length === 0 ? 'No patients yet.' : 'No patients match.'}
            testId="patients"
            rowTestId="patient-item"
            phoneCard={(row) => (
              <Stack className="patient-card">
                <Stack direction="row" className="card-head">
                  <Typography className="card-title">{row.pet.name}</Typography>
                  <StatusDot {...petStatus(row.pet)} />
                </Stack>
                <Typography variant="body2" className="muted">
                  {speciesLabel(row.pet.species)} · {row.owner.displayName}
                </Typography>
              </Stack>
            )}
          />
        )}
      </QueryView>
    </Stack>
  );
}
