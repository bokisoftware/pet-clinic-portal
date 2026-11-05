import { useEffect, useState } from 'react';
import './RecordFormDialog.css';
import { Controller, useForm } from 'react-hook-form';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Alert from '@mui/material/Alert';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { fieldErrorsOf, isProblem } from '../../api/problems';
import { nowLocalInput } from '../../lib/format';
import { RECORD_KIND_LABEL } from '../../lib/records';
import { MedicationField } from '../MedicationField';
import { VisitMedications } from './VisitMedications';
import { RefineNotePanel } from '../RefineNotePanel';
import { FormSheet } from '../FormSheet';
import {
  type RecordFormValues,
  type Props,
  type RefinableField,
  type ChoiceField,
  type ChoiceOption,
  type Validation,
} from './RecordFormDialog.types';
import { FIELD_FOR_PATH, MODALITIES, LAB_FLAGS, SEVERITIES } from './RecordFormDialog.constants';
import { toRecordInput, emptyValues } from './RecordFormDialog.helpers';

export function RecordFormDialog({ open, kinds, onSubmit, onClose, onRefine, species }: Props) {
  const form = useForm<RecordFormValues>({ defaultValues: emptyValues(kinds[0] ?? 'note') });
  const kind = form.watch('kind');
  const rootError = form.formState.errors.root?.message;
  const [refining, setRefining] = useState<RefinableField | null>(null);

  useEffect(() => {
    if (open) form.setValue('occurredAt', nowLocalInput());
    setRefining(null);
  }, [open, form]);

  useEffect(() => {
    setRefining(null);
  }, [kind]);

  const refineFor = (name: RefinableField) => {
    if (!onRefine) return null;
    const value = form.getValues(name);
    if (refining === name)
      return (
        <RefineNotePanel
          source={value}
          refine={onRefine}
          onAccept={(refined) => {
            form.setValue(name, refined, { shouldDirty: true, shouldValidate: true });
            setRefining(null);
          }}
          onClose={() => setRefining(null)}
        />
      );
    return (
      <Button
        className="refine-button"
        size="small"
        startIcon={<AutoAwesomeIcon />}
        disabled={!form.watch(name).trim()}
        onClick={() => setRefining(name)}
        data-testid="refine-with-ai-button"
      >
        Refine with AI
      </Button>
    );
  };

  async function submit(values: RecordFormValues) {
    try {
      await onSubmit(toRecordInput(values));
      form.reset(emptyValues(values.kind));
      onClose();
    } catch (err) {
      const details = fieldErrorsOf(err);
      let shown = false;
      for (const detail of details) {
        const field = FIELD_FOR_PATH[detail.path];
        if (field) {
          form.setError(field, { message: detail.message });
          shown = true;
        }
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

  const text = (
    name: keyof RecordFormValues,
    label: string,
    testId: string,
    extra: Record<string, unknown> = {},
    required = true,
    validate?: (value: string) => Validation,
  ) => (
    <Controller
      name={name}
      control={form.control}
      rules={{
        ...(required ? { required: `${label} is required` } : {}),
        ...(validate
          ? { validate: (value: unknown) => validate(typeof value === 'string' ? value : '') }
          : {}),
      }}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          value={typeof field.value === 'string' ? field.value : ''}
          label={label}
          fullWidth
          error={fieldState.invalid}
          helperText={fieldState.error?.message}
          slotProps={{
            inputLabel: extra['type'] ? { shrink: true } : {},
            htmlInput: { 'data-testid': testId, ...extra },
          }}
          {...(extra['type'] ? { type: String(extra['type']) } : {})}
        />
      )}
    />
  );

  const choice = (name: ChoiceField, label: string, testId: string, options: ChoiceOption[]) => (
    <Controller
      name={name}
      control={form.control}
      render={({ field }) => (
        <TextField
          {...field}
          select
          label={label}
          fullWidth
          slotProps={{
            select: { native: true },
            inputLabel: { shrink: true },
            htmlInput: { 'data-testid': testId },
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </TextField>
      )}
    />
  );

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
          control={form.control}
          render={({ field }) => (
            <TextField
              {...field}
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
        {text('occurredAt', 'When', 'record-occurred-at-input', { type: 'datetime-local' })}
      </div>

      {kind === 'weight' &&
        text(
          'kg',
          'Weight (kg)',
          'record-kg-input',
          { type: 'number', step: '0.1', min: '0' },
          true,
          (value) => (Number(value) > 0 ? true : 'Must be above 0'),
        )}
      {kind === 'vaccination' && (
        <div className="row">
          {text('vaccine', 'Vaccine', 'record-vaccine-input')}
          {text('nextDueAt', 'Next due', 'record-next-due-input', { type: 'date' }, false)}
        </div>
      )}
      {kind === 'medication' && (
        <>
          <Controller
            name="name"
            control={form.control}
            rules={{ required: 'Medication is required' }}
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
            {text('dosage', 'Dosage', 'record-dosage-input')}
            {text(
              'durationDays',
              'Days (optional)',
              'record-duration-input',
              { type: 'number', min: '1' },
              false,
            )}
          </div>
        </>
      )}
      {kind === 'visit' && (
        <>
          {text('diagnosis', 'Diagnosis', 'record-diagnosis-input')}
          <VisitMedications control={form.control} species={species} />
          {text('followUpAt', 'Follow-up', 'record-follow-up-input', { type: 'date' }, false)}
        </>
      )}
      {kind === 'note' && (
        <>
          {text('text', 'Note', 'record-note-input')}
          {refineFor('text')}
        </>
      )}
      {kind === 'lab' && (
        <>
          <div className="row">
            {text('test', 'Test', 'record-lab-test-input')}
            {text('result', 'Result', 'record-lab-result-input')}
          </div>
          <div className="row">
            {text('unit', 'Unit', 'record-lab-unit-input', {}, false)}
            {text('referenceRange', 'Reference range', 'record-lab-range-input', {}, false)}
            {choice('flag', 'Flag', 'record-lab-flag-select', LAB_FLAGS)}
          </div>
        </>
      )}
      {kind === 'imaging' && (
        <>
          <div className="row">
            {choice('modality', 'Modality', 'record-imaging-modality-select', MODALITIES)}
            {text('region', 'Region', 'record-imaging-region-input')}
          </div>
          {text('findings', 'Findings', 'record-imaging-findings-input')}
          {refineFor('findings')}
        </>
      )}
      {kind === 'procedure' && (
        <>
          {text('procedure', 'Procedure', 'record-procedure-input')}
          {text('notes', 'Notes', 'record-procedure-notes-input', {}, false)}
          {refineFor('notes')}
        </>
      )}
      {kind === 'allergy' && (
        <>
          <div className="row">
            {text('substance', 'Substance', 'record-allergy-substance-input')}
            {choice('severity', 'Severity', 'record-allergy-severity-select', SEVERITIES)}
          </div>
          {text('reaction', 'Reaction', 'record-allergy-reaction-input', {}, false)}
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
