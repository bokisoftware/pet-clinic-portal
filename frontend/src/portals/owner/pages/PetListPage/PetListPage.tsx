import './PetListPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useSheet } from '../../../../hooks/useSheet';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import SearchIcon from '@mui/icons-material/Search';
import { useSearchParams } from 'react-router';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { PetFormDialog } from '../../components/PetFormDialog';
import { PetCard } from '../../components/PetCard';
import { useQuery } from '@tanstack/react-query';
import { listPetsOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import type { Pet } from '../../../../api/generated';

const SEARCH_FROM = 7;

function matches(pet: Pet, needle: string): boolean {
  return [pet.name, pet.breed ?? '', pet.species, pet.microchip ?? '']
    .join(' ')
    .toLowerCase()
    .includes(needle);
}

export function PetListPage() {
  const pets = useQuery(listPetsOptions());
  const adding = useSheet();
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
          <Button variant="contained" onClick={adding.show} data-testid="add-pet-button">
            Add pet
          </Button>
        }
      />
      <QueryView
        query={pets}
        loading="Loading pets"
        error="Your pets could not be loaded."
        isEmpty={() => all.length === 0}
        empty={
          <Paper variant="outlined">
            <EmptyState
              message="No pets yet"
              testId="pet-list-empty"
              action={
                <Button variant="outlined" onClick={adding.show}>
                  Add pet
                </Button>
              }
            />
          </Paper>
        }
      >
        {() => (
          <>
            {all.length >= SEARCH_FROM && (
              <TextField
                className="search"
                hiddenLabel
                size="small"
                value={query}
                placeholder="Search"
                onChange={(event) => onSearch(event.target.value)}
                slotProps={{
                  htmlInput: { 'aria-label': 'Search', 'data-testid': 'pet-search-input' },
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
            {visible.length === 0 ? (
              <Paper variant="outlined">
                <EmptyState message="No pets match" testId="pet-search-empty" />
              </Paper>
            ) : (
              <Box className="grid">
                {visible.map((pet) => (
                  <PetCard key={pet.id} pet={pet} />
                ))}
              </Box>
            )}
          </>
        )}
      </QueryView>
      <PetFormDialog key={adding.key} open={adding.open} onClose={adding.hide} />
    </Box>
  );
}
