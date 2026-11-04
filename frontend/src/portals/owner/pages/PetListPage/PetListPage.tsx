import './PetListPage.css';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import SearchIcon from '@mui/icons-material/Search';
import { useSearchParams } from 'react-router';
import type { Pet } from '../../../../api/generated/portal';
import { EmptyState } from '../../../../components/EmptyState';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { PetFormDialog } from '../../../../components/PetFormDialog';
import { PetCard } from '../../components/PetCard';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  listPetsOptions,
  createPetMutation,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';

const SEARCH_FROM = 7;

function matches(pet: Pet, needle: string): boolean {
  return [pet.name, pet.breed ?? '', pet.species, pet.microchip ?? '']
    .join(' ')
    .toLowerCase()
    .includes(needle);
}

export function PetListPage() {
  const pets = useQuery(listPetsOptions());
  const createPet = useMutation(createPetMutation());
  const [adding, setAdding] = useState(false);
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const needle = query.trim().toLowerCase();
  const all = pets.data ?? [];
  const visible = needle ? all.filter((pet) => matches(pet, needle)) : all;

  function onSearch(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set('q', value);
    else next.delete('q');
    setParams(next, { replace: true });
  }

  return (
    <Box component="section" className="pet-list-page" data-testid="pet-list-page">
      <PageHeader
        title="Pets"
        actions={
          <Button variant="contained" onClick={() => setAdding(true)} data-testid="add-pet-button">
            Add pet
          </Button>
        }
      />
      {pets.isPending && <LoadingState label="Loading pets" />}
      {pets.isError && (
        <ErrorState message="Your pets could not be loaded." onRetry={() => void pets.refetch()} />
      )}
      {pets.isSuccess && all.length >= SEARCH_FROM && (
        <TextField
          className="search"
          hiddenLabel
          size="small"
          value={query}
          placeholder="Search pets"
          onChange={(event) => onSearch(event.target.value)}
          slotProps={{
            htmlInput: { 'aria-label': 'Search pets', 'data-testid': 'pet-search-input' },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
      )}
      {pets.isSuccess && all.length === 0 && (
        <Paper variant="outlined">
          <EmptyState
            message="No pets yet"
            testId="pet-list-empty"
            action={
              <Button variant="outlined" onClick={() => setAdding(true)}>
                Add pet
              </Button>
            }
          />
        </Paper>
      )}
      {pets.isSuccess && all.length > 0 && visible.length === 0 && (
        <Paper variant="outlined">
          <EmptyState message="No pets match" testId="pet-search-empty" />
        </Paper>
      )}
      {visible.length > 0 && (
        <Box className="grid">
          {visible.map((pet) => (
            <PetCard key={pet.id} pet={pet} />
          ))}
        </Box>
      )}
      <PetFormDialog
        open={adding}
        onClose={() => setAdding(false)}
        onSubmit={async (values) => {
          await createPet.mutateAsync({ body: values });
        }}
      />
    </Box>
  );
}
