import './VisitMedications.css';
import { Controller, useFieldArray, type Control } from 'react-hook-form';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import DeleteIcon from '@mui/icons-material/Delete';
import type { PetSpecies } from '../../../api/generated/portal';
import { MedicationField } from '../../MedicationField';
import type { RecordFormValues } from '../RecordFormDialog';

type Props = { control: Control<RecordFormValues>; species?: PetSpecies | undefined };

export function VisitMedications({ control, species }: Props) {
  const medications = useFieldArray({ control, name: 'medications' });
  return (
    <div className="visit-medications" data-testid="visit-medications">
      {medications.fields.map((m, i) => (
        <div className="medication" key={m.id} data-testid="visit-medication-row">
          <Controller
            name={`medications.${i}.name`}
            control={control}
            rules={{ required: 'Required' }}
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
            name={`medications.${i}.dosage`}
            control={control}
            rules={{ required: 'Required' }}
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
            name={`medications.${i}.durationDays`}
            control={control}
            rules={{ validate: (v) => !v || Number(v) >= 1 || 'Days ≥ 1' }}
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
            onClick={() => medications.remove(i)}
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
