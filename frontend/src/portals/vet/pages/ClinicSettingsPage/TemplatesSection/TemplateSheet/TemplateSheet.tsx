import './TemplateSheet.css';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import MenuItem from '@mui/material/MenuItem';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import { SECTIONS } from './sections';
import { FormSheet } from '../../../../../../components/FormSheet';
import { applyServerErrors } from '../../../../../../lib/saveBarForm';
import type { TemplateKind, TemplateResponse } from '../../../../../../api/generated/documents';
import { useMutation } from '@tanstack/react-query';
import {
  createTemplateMutation,
  updateTemplateMutation,
} from '../../../../../../api/generated/documents/@tanstack/react-query.gen';
import { bodyResolver } from '../../../../../../lib/bodyResolver';
import { zTemplateBody, zTemplatePatch } from '../../../../../../api/generated/documents/zod.gen';
import { type TemplateBody, type TemplatePatch } from '../../../../../../api/generated/documents';

type Props = {
  open: boolean;
  clinicId: string;
  template: TemplateResponse | null;
  onClose: () => void;
};

type Values = {
  kind: TemplateKind;
  name: string;
  isDefault: boolean;
  intro: string;
  closing: string;
  sections: string[];
};

const PLACEHOLDERS = '{{ pet.name }}, {{ owner.name }}, {{ vet.name }}, {{ clinic.name }}, {{ date }}';

function toValues(template: TemplateResponse | null): Values {
  return template
    ? {
        kind: template.kind,
        name: template.name,
        isDefault: template.isDefault,
        intro: template.intro,
        closing: template.closing,
        sections: template.sections,
      }
    : {
        kind: 'visit_report',
        name: '',
        isDefault: false,
        intro: 'Dear {{ owner.name }}, here is the report of {{ pet.name }}’s visit on {{ date }}.',
        closing: 'Kind regards,\n{{ vet.name }}',
        sections: SECTIONS.visit_report.map((section) => section.value),
      };
}

function toBody(values: Values): TemplateBody {
  return {
    kind: values.kind,
    name: values.name.trim(),
    isDefault: values.isDefault,
    intro: values.intro,
    closing: values.closing,
    sections: SECTIONS[values.kind].map((s) => s.value).filter((s) => values.sections.includes(s)),
  };
}

function toPatch(values: Values): TemplatePatch {
  const { kind: _kind, ...patch } = toBody(values);
  return patch;
}

export function TemplateSheet({ open, clinicId, template, onClose }: Props) {
  const create = useMutation(createTemplateMutation());
  const update = useMutation(updateTemplateMutation());
  const form = useForm<Values>({
    defaultValues: toValues(template),
    resolver: template ? bodyResolver(zTemplatePatch, toPatch) : bodyResolver(zTemplateBody, toBody),
  });
  const kind = form.watch('kind');
  const rootError = form.formState.errors.root?.message;

  useEffect(() => {
    if (open) form.reset(toValues(template));
  }, [open, template, form]);

  async function submit(values: Values) {
    try {
      if (template) await update.mutateAsync({ path: { template_id: template.id }, body: toPatch(values) });
      else await create.mutateAsync({ path: { clinic_id: clinicId }, body: toBody(values) });
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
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
      submitting={form.formState.isSubmitting}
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
              form.setValue(
                'sections',
                SECTIONS[event.target.value as TemplateKind].map((section) => section.value),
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
            helperText={fieldState.error?.message ?? PLACEHOLDERS}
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
