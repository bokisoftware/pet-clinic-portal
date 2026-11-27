import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import './BasicFields.css';
import { Controller } from 'react-hook-form';
import { MedicationField } from '../MedicationField';
import { RecordTextField } from '../RecordTextField';
import type { KindFieldsProps } from '../RecordFormDialog.types';

export function BasicFields({ kind, control, species, refineAction }: KindFieldsProps) {
  return (
    <div className="basic-fields">
      {kind === 'weight' && (
        <RecordTextField
          control={control}
          name="kg"
          label="Weight (kg)"
          testId="record-kg-input"
          type="number"
          step="0.1"
          min="0"
        />
      )}
      {kind === 'vaccination' && (
        <div className="row">
          <RecordTextField control={control} name="vaccine" label="Vaccine" testId="record-vaccine-input" />
          <RecordTextField
            control={control}
            name="nextDueAt"
            label="Next due"
            testId="record-next-due-input"
            type="date"
          />
        </div>
      )}
      {kind === 'medication' && (
        <>
          <Controller
            name="name"
            control={control}
            render={({ field, fieldState }) => (
              <MedicationField
                value={field.value}
                onChange={field.onChange}
                label="Medication"
                testId="record-medication-name-input"
                species={species}
                error={fieldState.error?.message}
              />
            )}
          />
          <div className="row">
            <RecordTextField control={control} name="dosage" label="Dosage" testId="record-dosage-input" />
            <RecordTextField
              control={control}
              name="durationDays"
              label="Days (optional)"
              testId="record-duration-input"
              type="number"
              min="1"
            />
          </div>
        </>
      )}
      {kind === 'note' && (
        <>
          <RecordTextField control={control} name="text" label="Note" testId="record-note-input" />
          {refineAction('text')}
          {refineAction('text') !== null && (
            <Controller
              name="shared"
              control={control}
              render={({ field }) => (
                <FormControlLabel
                  label="Visible to the owner"
                  control={
                    <Checkbox
                      checked={field.value}
                      onChange={(_, checked) => field.onChange(checked)}
                      data-testid="record-shared-checkbox"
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
