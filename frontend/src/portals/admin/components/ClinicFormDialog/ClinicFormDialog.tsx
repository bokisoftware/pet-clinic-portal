import './ClinicFormDialog.css';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm, useWatch } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import { createClinicMutation } from '../../../../api/generated/@tanstack/react-query.gen';
import { FormSheet } from '../../../../components/ui/FormSheet';
import { bodyResolver } from '../../../../lib/bodyResolver';
import type { ClinicFormValues, Props, TextFieldName } from './ClinicFormDialog.types';
import { DAYS, DAY_LABEL } from '../../../../lib/openingHours';
import { CLINIC_FORM, NEW_CLINIC } from './ClinicFormDialog.constants';
import { clinicField, showServerErrors, toClinicInput } from './ClinicFormDialog.helpers';

export function ClinicFormDialog({ open, onClose, onCreated }: Props) {
  const create = useMutation(createClinicMutation());
  const form = useForm<ClinicFormValues>({
    defaultValues: NEW_CLINIC,
    resolver: bodyResolver(CLINIC_FORM, toClinicInput, clinicField),
  });
  const rootError = form.formState.errors.root?.message;
  const hours = useWatch({ control: form.control, name: 'hours' });

  function submit(values: ClinicFormValues) {
    create.mutate(
      { body: toClinicInput(values) },
      { onSuccess: (created) => onCreated(created), onError: (err) => showServerErrors(form, err) },
    );
  }

  const text = (name: TextFieldName, label: string, testId: string) => (
    <Controller
      name={name}
      control={form.control}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          label={label}
          fullWidth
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
      title="New clinic"
      onSubmit={form.handleSubmit(submit)}
      submitLabel="Create clinic"
      submitting={create.isPending}
      submitTestId="save-clinic-button"
      testId="clinic-form-dialog"
    >
      {text('name', 'Name', 'clinic-name-input')}
      <div className="row">
        {text('slug', 'Portal name', 'clinic-slug-input')}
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
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                  type="time"
                  size="small"
                  disabled={!hours[d].open}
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
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                  type="time"
                  size="small"
                  disabled={!hours[d].open}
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
