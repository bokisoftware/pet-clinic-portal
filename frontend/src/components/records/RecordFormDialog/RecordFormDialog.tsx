import './RecordFormDialog.css';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import { createRecordMutation } from '../../../api/generated/@tanstack/react-query.gen';
import { useRefineNotes } from '../../../lib/useRefineNotes';
import TextField from '@mui/material/TextField';
import Alert from '@mui/material/Alert';
import { zCreateRecordBody } from '../../../api/generated/zod.gen';
import { bodyResolver } from '../../../lib/bodyResolver';
import { RECORD_KIND_LABEL } from '../../../lib/records';
import { FormSheet } from '../../ui/FormSheet';
import { RecordTextField } from './RecordTextField';
import { BasicFields } from './BasicFields';
import { ClinicalFields } from './ClinicalFields';
import { RefineAction } from './RefineAction';
import type { Props, RecordFormValues, RefinableField } from './RecordFormDialog.types';
import { toRecordInput, emptyValues, recordField, showServerErrors } from './RecordFormDialog.helpers';

export function RecordFormDialog({ open, petId, kinds, onClose, canRefine = false, species }: Props) {
  const form = useForm<RecordFormValues>({
    defaultValues: emptyValues(kinds[0] ?? 'note'),
    resolver: bodyResolver(zCreateRecordBody, toRecordInput, recordField),
  });
  const { control } = form;
  const kind = useWatch({ control: form.control, name: 'kind' });
  const [text, findings, notes] = useWatch({ control: form.control, name: ['text', 'findings', 'notes'] });
  const refinable: Record<RefinableField, string> = { text, findings, notes };
  const rootError = form.formState.errors.root?.message;
  const createRecord = useMutation(createRecordMutation());
  const refine = useRefineNotes(petId);
  const [refining, setRefining] = useState<RefinableField | null>(null);

  function refineAction(name: RefinableField) {
    if (!canRefine) return null;
    return (
      <RefineAction
        value={refinable[name]}
        active={refining === name}
        refine={refine}
        onStart={() => setRefining(name)}
        onAccept={(refined) => {
          form.setValue(name, refined, { shouldDirty: true, shouldValidate: true });
          setRefining(null);
        }}
        onClose={() => setRefining(null)}
      />
    );
  }

  function submit(values: RecordFormValues) {
    createRecord.mutate(
      { path: { id: petId }, body: toRecordInput(values) },
      { onSuccess: onClose, onError: (err) => showServerErrors(form.setError, values, err) },
    );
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
      submitting={createRecord.isPending}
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

      <BasicFields kind={kind} control={control} species={species} refineAction={refineAction} />
      <ClinicalFields kind={kind} control={control} species={species} refineAction={refineAction} />

      {rootError && (
        <Alert severity="error" data-testid="record-form-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  );
}
