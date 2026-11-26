import { PickerField } from '../../../../components/ui/PickerField';
import './ClinicFormDialog.css';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import { createClinicMutation } from '../../../../api/generated/@tanstack/react-query.gen';
import { FormSheet } from '../../../../components/ui/FormSheet';
import { bodyResolver } from '../../../../lib/bodyResolver';
import { FormTextField } from '../../../../components/ui/FormTextField';
import type { ClinicFormValues, Props } from './ClinicFormDialog.types';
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
      <FormTextField control={form.control} name="name" label="Name" testId="clinic-name-input" />
      <div className="row">
        <FormTextField control={form.control} name="slug" label="Portal name" testId="clinic-slug-input" />
        <FormTextField
          control={form.control}
          name="timezone"
          label="Time zone"
          testId="clinic-timezone-input"
        />
      </div>
      <FormTextField control={form.control} name="address" label="Address" testId="clinic-address-input" />
      <Typography variant="subtitle2">Opening hours</Typography>
      <div className="hours">
        {DAYS.map((day) => (
          <div className="day" key={day} data-testid={`hours-${day}`}>
            <Controller
              name={`hours.${day}.open`}
              control={form.control}
              render={({ field }) => (
                <FormControlLabel
                  className="day-label"
                  label={DAY_LABEL[day]}
                  control={
                    <Checkbox
                      checked={field.value}
                      onChange={(event) => field.onChange(event.target.checked)}
                      data-testid={`hours-${day}-open-checkbox`}
                    />
                  }
                />
              )}
            />
            <Controller
              name={`hours.${day}.from`}
              control={form.control}
              render={({ field, fieldState }) => (
                <PickerField
                  kind="time"
                  value={field.value}
                  onChange={field.onChange}
                  size="small"
                  ariaLabel={`${DAY_LABEL[day]} opens`}
                  testId={`hours-${day}-from-input`}
                  disabled={!hours[day].open}
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                />
              )}
            />
            <Controller
              name={`hours.${day}.to`}
              control={form.control}
              render={({ field, fieldState }) => (
                <PickerField
                  kind="time"
                  value={field.value}
                  onChange={field.onChange}
                  size="small"
                  ariaLabel={`${DAY_LABEL[day]} closes`}
                  testId={`hours-${day}-to-input`}
                  disabled={!hours[day].open}
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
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
