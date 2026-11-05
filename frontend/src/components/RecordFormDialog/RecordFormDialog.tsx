import './RecordFormDialog.css';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import Alert from '@mui/material/Alert';
import { zCreateRecordBody } from '../../api/generated/zod.gen';
import { fieldErrorsOf, isProblem } from '../../api/problems';
import { bodyResolver } from '../../lib/bodyResolver';
import { RECORD_KIND_LABEL } from '../../lib/records';
import { MedicationField } from '../MedicationField';
import { FormSheet } from '../FormSheet';
import { VisitMedications } from './VisitMedications';
import { RecordTextField } from './RecordTextField';
import { RecordChoiceField } from './RecordChoiceField';
import { RefineAction } from './RefineAction';
import type { Props, RecordFormValues, RefinableField } from './RecordFormDialog.types';
import { MODALITIES, LAB_FLAGS, SEVERITIES } from './RecordFormDialog.constants';
import { toRecordInput, emptyValues, recordField } from './RecordFormDialog.helpers';

export function RecordFormDialog({ open, kinds, onSubmit, onClose, onRefine, species }: Props) {
  const form = useForm<RecordFormValues>({
    defaultValues: emptyValues(kinds[0] ?? 'note'),
    resolver: bodyResolver(zCreateRecordBody, toRecordInput, recordField),
  });
  const { control } = form;
  const kind = form.watch('kind');
  const rootError = form.formState.errors.root?.message;
  const [refining, setRefining] = useState<RefinableField | null>(null);

  function refineAction(name: RefinableField) {
    if (!onRefine) return null;
    return (
      <RefineAction
        value={form.watch(name)}
        active={refining === name}
        refine={onRefine}
        onStart={() => setRefining(name)}
        onAccept={(refined) => {
          form.setValue(name, refined, { shouldDirty: true, shouldValidate: true });
          setRefining(null);
        }}
        onClose={() => setRefining(null)}
      />
    );
  }

  async function submit(values: RecordFormValues) {
    try {
      await onSubmit(toRecordInput(values));
      onClose();
    } catch (err) {
      const details = fieldErrorsOf(err);
      let shown = false;
      for (const detail of details) {
        const field = recordField(detail.path.split('.'), values);
        if (!field) continue;
        form.setError(field, { message: detail.message });
        shown = true;
      }
      if (!shown)
        form.setError('root', {
          message:
            isProblem(err) && details.length === 0
              ? err.detail
              : 'Saving failed. Check the fields and try again.',
        });
    }
  }

  return (
    <FormSheet
      className="record-form-dialog"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      title="Add a record"
      onSubmit={form.handleSubmit(submit)}
      submitLabel="Save record"
      submitting={form.formState.isSubmitting}
      submitTestId="save-record-button"
      testId="add-record-dialog"
    >
      <div className="row">
        <Controller
          name="kind"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              onChange={(event) => {
                field.onChange(event);
                setRefining(null);
              }}
              select
              label="Kind"
              fullWidth
              slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'record-kind-select' } }}
            >
              {kinds.map((option) => (
                <option key={option} value={option}>
                  {RECORD_KIND_LABEL[option]}
                </option>
              ))}
            </TextField>
          )}
        />
        <RecordTextField
          control={control}
          name="occurredAt"
          label="When"
          testId="record-occurred-at-input"
          type="datetime-local"
        />
      </div>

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
      {kind === 'visit' && (
        <>
          <RecordTextField
            control={control}
            name="diagnosis"
            label="Diagnosis"
            testId="record-diagnosis-input"
          />
          <VisitMedications control={control} species={species} />
          <RecordTextField
            control={control}
            name="followUpAt"
            label="Follow-up"
            testId="record-follow-up-input"
            type="date"
          />
        </>
      )}
      {kind === 'note' && (
        <>
          <RecordTextField control={control} name="text" label="Note" testId="record-note-input" />
          {refineAction('text')}
        </>
      )}
      {kind === 'lab' && (
        <>
          <div className="row">
            <RecordTextField control={control} name="test" label="Test" testId="record-lab-test-input" />
            <RecordTextField
              control={control}
              name="result"
              label="Result"
              testId="record-lab-result-input"
            />
          </div>
          <div className="row">
            <RecordTextField control={control} name="unit" label="Unit" testId="record-lab-unit-input" />
            <RecordTextField
              control={control}
              name="referenceRange"
              label="Reference range"
              testId="record-lab-range-input"
            />
            <RecordChoiceField
              control={control}
              name="flag"
              label="Flag"
              testId="record-lab-flag-select"
              options={LAB_FLAGS}
            />
          </div>
        </>
      )}
      {kind === 'imaging' && (
        <>
          <div className="row">
            <RecordChoiceField
              control={control}
              name="modality"
              label="Modality"
              testId="record-imaging-modality-select"
              options={MODALITIES}
            />
            <RecordTextField
              control={control}
              name="region"
              label="Region"
              testId="record-imaging-region-input"
            />
          </div>
          <RecordTextField
            control={control}
            name="findings"
            label="Findings"
            testId="record-imaging-findings-input"
          />
          {refineAction('findings')}
        </>
      )}
      {kind === 'procedure' && (
        <>
          <RecordTextField
            control={control}
            name="procedure"
            label="Procedure"
            testId="record-procedure-input"
          />
          <RecordTextField
            control={control}
            name="notes"
            label="Notes"
            testId="record-procedure-notes-input"
          />
          {refineAction('notes')}
        </>
      )}
      {kind === 'allergy' && (
        <>
          <div className="row">
            <RecordTextField
              control={control}
              name="substance"
              label="Substance"
              testId="record-allergy-substance-input"
            />
            <RecordChoiceField
              control={control}
              name="severity"
              label="Severity"
              testId="record-allergy-severity-select"
              options={SEVERITIES}
            />
          </div>
          <RecordTextField
            control={control}
            name="reaction"
            label="Reaction"
            testId="record-allergy-reaction-input"
          />
        </>
      )}

      {rootError && (
        <Alert severity="error" data-testid="record-form-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  );
}
