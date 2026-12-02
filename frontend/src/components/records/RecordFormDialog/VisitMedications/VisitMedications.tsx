import './VisitMedications.css';
import { Controller, useFieldArray } from 'react-hook-form';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import DeleteIcon from '@mui/icons-material/Delete';
import { MedicationField } from '../MedicationField';
import type { Control } from 'react-hook-form';
import type { PetSpecies } from '../../../../api/generated';
import type { RecordFormValues } from '../RecordFormDialog';

export type Props = { control: Control<RecordFormValues>; species?: PetSpecies | undefined };

export function VisitMedications({ control, species }: Props) {
  const medications = useFieldArray({ control, name: 'medications' });
  return (
    <div className="visit-medications" data-testid="visit-medications">
      {medications.fields.map((medication, index) => (
        <div className="medication" key={medication.id} data-testid="visit-medication-row">
          <Controller
            name={`medications.${index}.name`}
            control={control}
            render={({ field, fieldState }) => (
              <MedicationField
                value={field.value}
                onChange={field.onChange}
                label="Medication"
                testId="visit-medication-name-input"
                species={species}
                error={fieldState.error ? ' ' : undefined}
              />
            )}
          />
          <Controller
            name={`medications.${index}.dosage`}
            control={control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label="Dosage"
                error={fieldState.invalid}
                slotProps={{ htmlInput: { 'data-testid': 'visit-medication-dosage-input' } }}
              />
            )}
          />
          <Controller
            name={`medications.${index}.durationDays`}
            control={control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                type="number"
                label="Days"
                error={fieldState.invalid}
                slotProps={{ htmlInput: { 'data-testid': 'visit-medication-days-input', min: '1' } }}
              />
            )}
          />
          <IconButton
            aria-label="Remove medication"
            onClick={() => medications.remove(index)}
            data-testid="remove-medication-button"
          >
            <DeleteIcon />
          </IconButton>
        </div>
      ))}
      <Button
        size="small"
        onClick={() => medications.append({ name: '', dosage: '', durationDays: '' })}
        data-testid="add-medication-button"
      >
        Add medication
      </Button>
    </div>
  );
}
