import './RecordFormDialog.css';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import { createRecordMutation } from '../../../api/generated/@tanstack/react-query.gen';
import { useRefineNotes } from '../../../hooks/useRefineNotes';
import TextField from '@mui/material/TextField';
import Alert from '@mui/material/Alert';
import { zCreateRecordBody } from '../../../api/generated/zod.gen';
import { bodyResolver } from '../../../lib/bodyResolver';
import { RECORD_KIND_LABEL } from '../../../utils/records';
import { FormSheet } from '../../ui/FormSheet';
import { RecordTextField } from './RecordTextField';
import { BasicFields } from './BasicFields';
import { ClinicalFields } from './ClinicalFields';
import { RefineAction } from './RefineAction';
import { toRecordInput, emptyValues, recordField, showServerErrors } from './RecordFormDialog.helpers';
import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import {
  type PetSpecies,
  type RecordKind,
  AllergySeverity,
  ImagingModality,
  LabFlag,
  type CreateRecordBody,
} from '../../../api/generated';
import { FLAG_LABEL, MODALITY_LABEL, SEVERITY_LABEL } from '../../../utils/records';

export const MODALITIES: ChoiceOption[] = Object.values(ImagingModality).map((value) => ({
  value,
  label: MODALITY_LABEL[value],
}));

export const LAB_FLAGS: ChoiceOption[] = [
  { value: '', label: '—' },
  ...Object.values(LabFlag).map((value) => ({ value, label: FLAG_LABEL[value] })),
];

export const SEVERITIES: ChoiceOption[] = Object.values(AllergySeverity).map((value) => ({
  value,
  label: SEVERITY_LABEL[value],
}));

export const KIND_FIELDS: Record<RecordKind, readonly (keyof RecordFormValues)[]> = {
  weight: ['kg'],
  vaccination: ['vaccine', 'nextDueAt'],
  medication: ['name', 'dosage', 'durationDays'],
  visit: ['diagnosis', 'medications', 'followUpAt'],
  note: ['text'],
  lab: ['test', 'result', 'unit', 'referenceRange', 'flag'],
  imaging: ['modality', 'region', 'findings'],
  procedure: ['procedure', 'notes'],
  allergy: ['substance', 'reaction', 'severity'],
};

export type RecordFormValues = {
  kind: RecordKind;
  occurredAt: string;
  kg: string;
  vaccine: string;
  nextDueAt: string;
  name: string;
  dosage: string;
  durationDays: string;
  diagnosis: string;
  medications: MedicationRow[];
  followUpAt: string;
  text: string;
  shared: boolean;
  test: string;
  result: string;
  unit: string;
  referenceRange: string;
  flag: LabFlag | '';
  modality: ImagingModality;
  region: string;
  findings: string;
  procedure: string;
  notes: string;
  substance: string;
  reaction: string;
  severity: AllergySeverity;
};

type MedicationRow = { name: string; dosage: string; durationDays: string };

export type ChoiceField = keyof Pick<RecordFormValues, 'flag' | 'modality' | 'severity'>;

export type TextFieldName = {
  [K in keyof RecordFormValues]: RecordFormValues[K] extends string ? K : never;
}[keyof RecordFormValues];

export type RecordControl = Control<RecordFormValues>;

export type ChoiceOption = { value: string; label: string };

export type Props = {
  open: boolean;
  petId: string;
  kinds: readonly RecordKind[];
  onClose: () => void;
  canRefine?: boolean | undefined;
  species?: PetSpecies | undefined;
};

export type RefinableField = 'text' | 'findings' | 'notes';

type RecordBody<K extends RecordKind> = Extract<CreateRecordBody, { kind: K }>;

export type RecordBuilders = {
  [K in RecordKind]: (values: RecordFormValues, occurredAt: string) => RecordBody<K>;
};

export type KindFieldsProps = {
  kind: RecordKind;
  control: RecordControl;
  species?: PetSpecies | undefined;
  refineAction: (name: RefinableField) => ReactNode;
};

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
          label="Date"
          testId="record-occurred-at-input"
          type="date"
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
