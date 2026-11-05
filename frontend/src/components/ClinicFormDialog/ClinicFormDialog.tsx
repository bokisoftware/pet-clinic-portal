import './ClinicFormDialog.css';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import { errorMessage, fieldErrorsOf, SAVE_FAILED } from '../../api/problems';
import { FormSheet } from '../FormSheet';
import { bodyResolver } from '../../lib/bodyResolver';
import { zCreateClinicBody } from '../../api/generated/zod.gen';
import type { ClinicFormValues, Props, TextFieldName } from './ClinicFormDialog.types';
import { DAYS, DAY_LABEL } from './ClinicFormDialog.constants';
import { toValues, toClinicInput } from './ClinicFormDialog.helpers';

export function ClinicFormDialog({ open, clinic, allowSlug = false, onSubmit, onClose }: Props) {
  const form = useForm<ClinicFormValues>({
    defaultValues: toValues(clinic),
    resolver: bodyResolver(zCreateClinicBody, toClinicInput),
  });
  const rootError = form.formState.errors.root?.message;

  useEffect(() => {
    if (open) form.reset(toValues(clinic));
  }, [open, clinic, form]);

  async function submit(values: ClinicFormValues) {
    try {
      await onSubmit(toClinicInput(values));
      onClose();
    } catch (err) {
      const details = fieldErrorsOf(err);
      for (const d of details) {
        const field = d.path.split('.')[0];
        if (field === 'slug' || field === 'name' || field === 'address' || field === 'timezone')
          form.setError(field, { message: d.message });
        else form.setError('root', { message: `${d.path}: ${d.message}` });
      }
      if (details.length === 0)
        form.setError('root', {
          message: errorMessage(err, SAVE_FAILED),
        });
    }
  }

  const text = (name: TextFieldName, label: string, testId: string, disabled = false) => (
    <Controller
      name={name}
      control={form.control}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          label={label}
          fullWidth
          disabled={disabled}
          error={fieldState.invalid}
          helperText={fieldState.error?.message}
          slotProps={{ htmlInput: { 'data-testid': testId } }}
        />
      )}
    />
  );

  return (
    <FormSheet
      className="clinic-form-dialog"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      title={clinic ? `Edit ${clinic.name}` : 'New clinic'}
      onSubmit={form.handleSubmit(submit)}
      submitLabel={clinic ? 'Save' : 'Create clinic'}
      submitting={form.formState.isSubmitting}
      submitTestId="save-clinic-button"
      testId="clinic-form-dialog"
    >
      {text('name', 'Name', 'clinic-name-input')}
      <div className="row">
        {text('slug', 'Portal name', 'clinic-slug-input', clinic !== undefined && !allowSlug)}
        {text('timezone', 'Time zone', 'clinic-timezone-input')}
      </div>
      {text('address', 'Address', 'clinic-address-input')}
      <Typography variant="subtitle2">Opening hours</Typography>
      <div className="hours">
        {DAYS.map((d) => (
          <div className="day" key={d} data-testid={`hours-${d}`}>
            <Controller
              name={`hours.${d}.open`}
              control={form.control}
              render={({ field }) => (
                <FormControlLabel
                  className="day-label"
                  label={DAY_LABEL[d]}
                  control={
                    <Checkbox
                      checked={field.value}
                      onChange={(e) => field.onChange(e.target.checked)}
                      data-testid={`hours-${d}-open-checkbox`}
                    />
                  }
                />
              )}
            />
            <Controller
              name={`hours.${d}.from`}
              control={form.control}
              render={({ field }) => (
                <TextField
                  {...field}
                  type="time"
                  size="small"
                  disabled={!form.watch(`hours.${d}.open`)}
                  slotProps={{
                    htmlInput: {
                      'aria-label': `${DAY_LABEL[d]} opens`,
                      'data-testid': `hours-${d}-from-input`,
                    },
                  }}
                />
              )}
            />
            <Controller
              name={`hours.${d}.to`}
              control={form.control}
              render={({ field }) => (
                <TextField
                  {...field}
                  type="time"
                  size="small"
                  disabled={!form.watch(`hours.${d}.open`)}
                  slotProps={{
                    htmlInput: {
                      'aria-label': `${DAY_LABEL[d]} closes`,
                      'data-testid': `hours-${d}-to-input`,
                    },
                  }}
                />
              )}
            />
          </div>
        ))}
      </div>
      {rootError && (
        <Alert severity="error" data-testid="clinic-form-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  );
}
