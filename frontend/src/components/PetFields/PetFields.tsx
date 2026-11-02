import './PetFields.css';
import { Controller, type Control } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';
import { SEXES, SPECIES, type PetFormValues } from '../../lib/petForm';

type Props = {
  control: Control<PetFormValues>;
};

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function PetFields({ control }: Props) {
  return (
    <div className="pet-fields">
      <Controller
        name="name"
        control={control}
        rules={{ required: 'Name is required' }}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Name"
            fullWidth
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'pet-name-input' } }}
          />
        )}
      />
      <div className="row">
        <Controller
          name="species"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              select
              label="Species"
              fullWidth
              slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'pet-species-select' } }}
            >
              {SPECIES.map((s) => (
                <option key={s} value={s}>
                  {capitalize(s)}
                </option>
              ))}
            </TextField>
          )}
        />
        <Controller
          name="sex"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              select
              label="Sex"
              fullWidth
              slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'pet-sex-select' } }}
            >
              {SEXES.map((s) => (
                <option key={s} value={s}>
                  {capitalize(s)}
                </option>
              ))}
            </TextField>
          )}
        />
      </div>
      <Controller
        name="breed"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            label="Breed"
            fullWidth
            slotProps={{ htmlInput: { 'data-testid': 'pet-breed-input' } }}
          />
        )}
      />
      <div className="row">
        <Controller
          name="birthDate"
          control={control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              type="date"
              label="Born"
              fullWidth
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { 'data-testid': 'pet-birth-date-input' },
              }}
            />
          )}
        />
        <Controller
          name="microchip"
          control={control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              label="Microchip"
              fullWidth
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              slotProps={{ htmlInput: { 'data-testid': 'pet-microchip-input' } }}
            />
          )}
        />
      </div>
      <Controller
        name="neutered"
        control={control}
        render={({ field }) => (
          <FormControlLabel
            className="neutered"
            label="Neutered"
            control={
              <Checkbox
                checked={field.value}
                onChange={(e) => field.onChange(e.target.checked)}
                data-testid="pet-neutered-checkbox"
              />
            }
          />
        )}
      />
    </div>
  );
}
