import './PetFormDialog.css';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import { errorMessage, fieldErrorsOf, SAVE_FAILED } from '../../api/client';
import type { CreatePetBody, Pet } from '../../api/generated/portal';
import { petFormValues, toPetInput, type PetFormValues } from '../../lib/petForm';
import { FormSheet } from '../FormSheet';
import { PetFields } from '../PetFields';
import { bodyResolver } from '../../lib/bodyResolver';
import { zCreatePetBody } from '../../api/generated/portal/zod.gen';

type Props = {
  open: boolean;
  pet?: Pet;
  onSubmit: (values: CreatePetBody) => Promise<void>;
  onClose: () => void;
};

export function PetFormDialog({ open, pet, onSubmit, onClose }: Props) {
  const form = useForm<PetFormValues>({
    defaultValues: petFormValues(pet),
    resolver: bodyResolver(zCreatePetBody, toPetInput),
  });
  const rootError = form.formState.errors.root?.message;

  useEffect(() => {
    if (open) form.reset(petFormValues(pet));
  }, [open, pet, form]);

  async function submit(values: PetFormValues) {
    try {
      await onSubmit(toPetInput(values));
      onClose();
    } catch (err) {
      const details = fieldErrorsOf(err);
      for (const d of details) {
        if (d.path in values) form.setError(d.path as keyof PetFormValues, { message: d.message });
      }
      if (details.length === 0) {
        form.setError('root', {
          message: errorMessage(err, SAVE_FAILED),
        });
      }
    }
  }

  return (
    <FormSheet
      className="pet-form-dialog"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      title={pet ? `Edit ${pet.name}` : 'Add a pet'}
      onSubmit={form.handleSubmit(submit)}
      submitLabel={pet ? 'Save' : 'Add pet'}
      submitting={form.formState.isSubmitting}
      submitTestId="save-pet-button"
      testId="pet-form-dialog"
    >
      <PetFields control={form.control} />
      {rootError && (
        <Alert severity="error" data-testid="pet-form-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  );
}
