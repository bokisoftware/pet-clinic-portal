import './MedicationField.css';
import { useEffect, useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { searchMedicationsOptions } from '../../api/generated/portal/@tanstack/react-query.gen';
import type { Medication, PetSpecies } from '../../api/generated/portal';

type Props = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  testId: string;
  species?: PetSpecies | undefined;
  error?: string | undefined;
};

const SEARCH_DELAY_MS = 250;

function detail(product: Medication): string {
  return [product.activeSubstances.join(', '), product.form, product.category].filter(Boolean).join(' · ');
}

export function MedicationField({ value, onChange, label, testId, species, error }: Props) {
  const [query, setQuery] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(value), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  const term = query.trim();
  const search = useQuery({
    ...searchMedicationsOptions({ query: { q: term, ...(species ? { species } : {}) } }),
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 60 * 60 * 1000,
  });
  const options = search.data ?? [];

  return (
    <Autocomplete<Medication, false, false, true>
      freeSolo
      className="medication-field"
      options={options}
      filterOptions={(all) => all}
      inputValue={value}
      onInputChange={(_, next, reason) => {
        if (reason !== 'reset') onChange(next);
      }}
      onChange={(_, chosen) => {
        if (chosen && typeof chosen !== 'string') onChange(chosen.name);
      }}
      getOptionLabel={(option) => (typeof option === 'string' ? option : option.name)}
      getOptionKey={(option) => (typeof option === 'string' ? option : option.id)}
      loading={search.isFetching}
      slotProps={{ popper: { className: 'medication-field' } }}
      renderOption={({ key, ...props }, option) => (
        <li key={key} {...props} data-testid="medication-option">
          <Stack className="option">
            <Typography variant="body2" className="name">
              {option.name}
            </Typography>
            <Typography variant="caption" className="detail">
              {detail(option)}
            </Typography>
          </Stack>
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          fullWidth
          error={Boolean(error)}
          helperText={error}
          slotProps={{ htmlInput: { ...params.inputProps, 'data-testid': testId } }}
        />
      )}
    />
  );
}
