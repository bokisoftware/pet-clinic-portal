import './SpecialtiesField.css';
import Autocomplete from '@mui/material/Autocomplete';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import { saveBarPopperProps } from '../../../lib/saveBar';
import { SPECIALTIES, specialtyLabel } from '../../../utils/specialties';

export type Props = { value: string[]; onChange: (value: string[]) => void; testId?: string };

export function SpecialtiesField({ value, onChange, testId }: Props) {
  return (
    <Autocomplete
      className="specialties-field"
      multiple
      disableCloseOnSelect
      options={SPECIALTIES}
      getOptionLabel={specialtyLabel}
      slotProps={{ popper: saveBarPopperProps }}
      value={value}
      onChange={(_, next) => onChange(next)}
      renderValue={(values, getItemProps) =>
        values.map((specialty, index) => (
          <Chip {...getItemProps({ index })} key={specialty} label={specialtyLabel(specialty)} size="small" />
        ))
      }
      renderInput={(params) => (
        <TextField
          {...params}
          label="Specialties"
          slotProps={{ htmlInput: { ...params.inputProps, 'data-testid': testId } }}
        />
      )}
    />
  );
}
