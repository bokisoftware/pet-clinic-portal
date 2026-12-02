import './TemplateSheet.css';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import MenuItem from '@mui/material/MenuItem';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import { FormSheet } from '../../../../../../components/ui/FormSheet';
import { applyServerErrors } from '../../../../../../lib/saveBarForm';
import { TemplateKind } from '../../../../../../api/generated';
import { oneOf } from '../../../../../../utils/oneOf';
import { useMutation } from '@tanstack/react-query';
import {
  createTemplateMutation,
  updateTemplateMutation,
} from '../../../../../../api/generated/@tanstack/react-query.gen';
import { bodyResolver } from '../../../../../../lib/bodyResolver';
import { zTemplateBody, zTemplatePatch } from '../../../../../../api/generated/zod.gen';
import { FieldChips } from './FieldChips';
import { toValues, toBody, toPatch, withField } from './TemplateSheet.helpers';
import type { TemplateResponse, TemplateSection } from '../../../../../../api/generated';

export const FIELDS = [
  { label: 'Pet name', code: '{{ pet.name }}' },
  { label: 'Owner name', code: '{{ owner.name }}' },
  { label: 'Vet name', code: '{{ vet.name }}' },
  { label: 'Clinic name', code: '{{ clinic.name }}' },
  { label: 'Date', code: '{{ date }}' },
] as const;

export const SECTIONS: Record<TemplateKind, SectionOption[]> = {
  visit_report: [
    { value: 'reason', label: 'Reason for the visit' },
    { value: 'visit', label: 'Findings and diagnosis' },
    { value: 'medications', label: 'Medications' },
    { value: 'vaccinations', label: 'Vaccinations' },
    { value: 'labs', label: 'Lab results' },
    { value: 'imaging', label: 'Imaging' },
    { value: 'procedures', label: 'Procedures' },
    { value: 'weights', label: 'Weight' },
    { value: 'notes', label: 'Notes' },
    { value: 'summary', label: 'Summary for the owner' },
  ],
  invoice: [
    { value: 'lines', label: 'Invoice lines' },
    { value: 'payment', label: 'Payment details' },
  ],
};

export type Props = {
  open: boolean;
  clinicId: string;
  template: TemplateResponse | null;
  onClose: () => void;
};

export type Values = {
  kind: TemplateKind;
  name: string;
  isDefault: boolean;
  intro: string;
  closing: string;
  sections: string[];
};

export type SectionOption = { value: TemplateSection; label: string };

export function TemplateSheet({ open, clinicId, template, onClose }: Props) {
  const create = useMutation(createTemplateMutation());
  const update = useMutation(updateTemplateMutation());
  const form = useForm<Values>({
    defaultValues: toValues(template),
    resolver: template ? bodyResolver(zTemplatePatch, toPatch) : bodyResolver(zTemplateBody, toBody),
  });
  const kind = useWatch({ control: form.control, name: 'kind' });
  const rootError = form.formState.errors.root?.message;

  function submit(values: Values) {
    const callbacks = { onSuccess: onClose, onError: (error: unknown) => applyServerErrors(form, error) };
    if (template) update.mutate({ path: { template_id: template.id }, body: toPatch(values) }, callbacks);
    else create.mutate({ path: { clinic_id: clinicId }, body: toBody(values) }, callbacks);
  }

  return (
    <FormSheet
      className="template-sheet"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      title={template ? `Edit ${template.name}` : 'New template'}
      onSubmit={form.handleSubmit(submit)}
      submitLabel="Save"
      submitting={create.isPending || update.isPending}
      submitTestId="save-template-button"
      testId="template-sheet"
    >
      <Controller
        name="kind"
        control={form.control}
        render={({ field }) => (
          <TextField
            {...field}
            select
            label="Document"
            disabled={template !== null}
            onChange={(event) => {
              field.onChange(event.target.value);
              const chosen = oneOf(Object.values(TemplateKind), event.target.value);
              if (chosen)
                form.setValue(
                  'sections',
                  SECTIONS[chosen].map((section) => section.value),
                );
            }}
            data-testid="template-kind-select"
          >
            <MenuItem value="visit_report">Visit report</MenuItem>
            <MenuItem value="invoice">Invoice</MenuItem>
          </TextField>
        )}
      />
      <Controller
        name="name"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Name"
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'template-name-input' } }}
          />
        )}
      />
      <FieldChips onInsert={(code) => form.setValue('intro', withField(form.getValues('intro'), code))} />
      <Controller
        name="intro"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Opening text"
            multiline
            minRows={2}
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'template-intro-input' } }}
          />
        )}
      />
      <Controller
        name="sections"
        control={form.control}
        render={({ field }) => (
          <FormGroup className="sections" data-testid="template-sections">
            <FormLabel component="legend">Sections</FormLabel>
            {SECTIONS[kind].map((section) => (
              <FormControlLabel
                key={section.value}
                label={section.label}
                control={
                  <Checkbox
                    checked={field.value.includes(section.value)}
                    onChange={(event) =>
                      field.onChange(
                        event.target.checked
                          ? [...field.value, section.value]
                          : field.value.filter((value) => value !== section.value),
                      )
                    }
                  />
                }
              />
            ))}
          </FormGroup>
        )}
      />
      <Controller
        name="closing"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Closing text"
            multiline
            minRows={2}
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'template-closing-input' } }}
          />
        )}
      />
      <Controller
        name="isDefault"
        control={form.control}
        render={({ field }) => (
          <FormControlLabel
            label="Use by default"
            control={
              <Switch
                checked={field.value}
                onChange={(event) => field.onChange(event.target.checked)}
                data-testid="template-default-switch"
              />
            }
          />
        )}
      />
      {rootError && (
        <Alert severity="error" data-testid="template-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  );
}
