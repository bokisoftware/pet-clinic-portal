import './PatientsPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router';
import type { Patient } from '../../../../api/generated';
import type { Column } from '../../../../components/ui/DataTable/DataTable.types';
import { DataTable } from '../../../../components/ui/DataTable';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { PetAvatar } from '../../../../components/pets/PetAvatar';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { describeAge, speciesLabel } from '../../../../lib/pets';
import { PatientFormDialog } from '../../components/PatientFormDialog';
import { useQuery } from '@tanstack/react-query';
import { listPatientsOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { patientHref, patientSearchText } from './PatientsPage.helpers';
import { SpeciesFilter } from './SpeciesFilter';
import { useSheet } from '../../../../lib/useSheet';

export function PatientsPage() {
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
              {row.pet.breed ?? speciesLabel(row.pet.species)}
            </Typography>
          </Stack>
        </Stack>
      ),
    },
    {
      key: 'species',
      header: 'Species',
      sortValue: (row) => row.pet.species,
      render: (row) => speciesLabel(row.pet.species),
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
      render: (row) => (
        <StatusDot
          label={row.pet.archivedAt ? 'archived' : 'active'}
          tone={row.pet.archivedAt ? 'neutral' : 'success'}
        />
      ),
    },
  ];

  const [params, setParams] = useSearchParams();
  const species = params.get('species') ?? '';
  const patients = useQuery(listPatientsOptions({ query: { includeArchived: false } }));
  const navigate = useNavigate();
  const adding = useSheet();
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
            onClick={adding.show}
            data-testid="add-patient-button"
          >
            Add patient
          </Button>
        }
      />
      <PatientFormDialog
        key={adding.key}
        open={adding.open}
        onClose={adding.hide}
        onCreated={(patient) => void navigate(patientHref(patient))}
      />
      <QueryView query={patients} loading="Loading patients" error="Patients could not be loaded.">
        {() => (
          <DataTable
            rows={rows}
            columns={columns}
            getRowId={(row) => row.pet.id}
            rowHref={patientHref}
            searchText={patientSearchText}
            searchPlaceholder="Search by pet, owner, phone or microchip"
            searchTestId="patient-search-input"
            defaultSort={{ key: 'name', direction: 'asc' }}
            emptyMessage="No patients match"
            testId="patients-table"
            rowTestId="patient-item"
            toolbar={<SpeciesFilter value={species} onChange={setSpecies} />}
            phoneCard={(row) => (
              <Stack direction="row" className="patient-card">
                <PetAvatar pet={row.pet} size="sm" />
                <Stack className="names">
                  <Typography variant="subtitle2" data-testid="patient-link">
                    {row.pet.name}
                  </Typography>
                  <Typography variant="caption" className="breed">
                    {row.pet.breed ?? speciesLabel(row.pet.species)} · {row.owner.displayName}
                  </Typography>
                </Stack>
              </Stack>
            )}
          />
        )}
      </QueryView>
    </Stack>
  );
}
