import { PickerField } from '../../../components/ui/PickerField';
import './PetFields.css';
import { Controller } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';
import { SEXES, SPECIES } from '../../../utils/petForm';
import type { Control } from 'react-hook-form';
import type { PetFormValues } from '../../../utils/petForm';

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export type Props = {
  control: Control<PetFormValues>;
  nameOnly?: boolean;
  basics?: boolean;
};

export function PetFields({ control, nameOnly = false, basics = false }: Props) {
  return (
    <div className="pet-fields">
      <Controller
        name="name"
        control={control}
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
      {!nameOnly && (
        <>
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
                  {SPECIES.map((choice) => (
                    <option key={choice} value={choice}>
                      {capitalize(choice)}
                    </option>
                  ))}
                </TextField>
              )}
            />
            {!basics && (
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
                    {SEXES.map((choice) => (
                      <option key={choice} value={choice}>
                        {capitalize(choice)}
                      </option>
                    ))}
                  </TextField>
                )}
              />
            )}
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
          {!basics && (
            <div className="row">
              <Controller
                name="birthDate"
                control={control}
                render={({ field, fieldState }) => (
                  <PickerField
                    kind="date"
                    value={field.value}
                    onChange={field.onChange}
                    label="Born"
                    fullWidth
                    error={fieldState.invalid}
                    helperText={fieldState.error?.message}
                    testId="pet-birth-date-input"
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
          )}
          {!basics && (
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
                      onChange={(event) => field.onChange(event.target.checked)}
                      data-testid="pet-neutered-checkbox"
                    />
                  }
                />
              )}
            />
          )}
        </>
      )}
    </div>
  );
}
