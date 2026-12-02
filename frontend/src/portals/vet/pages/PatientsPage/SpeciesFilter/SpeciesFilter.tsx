import './SpeciesFilter.css';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { SPECIES_OPTIONS } from '../../../../../utils/pets';

export type Props = { value: string; onChange: (species: string) => void };

export function SpeciesFilter({ value, onChange }: Props) {
  return (
    <TextField
      select
      size="small"
      hiddenLabel
      className="species-filter"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      slotProps={{ select: { displayEmpty: true }, htmlInput: { 'aria-label': 'Species' } }}
    >
      <MenuItem value="">All species</MenuItem>
      {SPECIES_OPTIONS.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );
}
