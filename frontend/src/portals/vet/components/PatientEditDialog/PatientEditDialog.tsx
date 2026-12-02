import './PatientEditDialog.css';
import { useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import { useMutation } from '@tanstack/react-query';
import { updatePatientMutation } from '../../../../api/generated/@tanstack/react-query.gen';
import { zCreatePetBody } from '../../../../api/generated/zod.gen';
import { PetFields } from '../../../../components/pets/PetFields';
import { FormSheet } from '../../../../components/ui/FormSheet';
import { bodyResolver } from '../../../../lib/bodyResolver';
import { petFormValues, toPetInput } from '../../../../utils/petForm';
import type { PetFormValues } from '../../../../utils/petForm';
import { applyServerErrors } from '../../../../lib/saveBarForm';
import type { Pet } from '../../../../api/generated';

export type Props = { open: boolean; pet: Pet; onClose: () => void };

export function PatientEditDialog({ open, pet, onClose }: Props) {
  const update = useMutation(updatePatientMutation());
  const form = useForm<PetFormValues>({
    defaultValues: petFormValues(pet),
    resolver: bodyResolver(zCreatePetBody, toPetInput),
  });
  const rootError = form.formState.errors.root?.message;

  function submit(values: PetFormValues) {
    update.mutate(
      { path: { id: pet.id }, body: toPetInput(values) },
      { onSuccess: onClose, onError: (error) => applyServerErrors(form, error) },
    );
  }

  return (
    <FormSheet
      className="patient-edit-dialog"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      title={`Edit ${pet.name}`}
      onSubmit={form.handleSubmit(submit)}
      submitLabel="Save"
      submitting={update.isPending}
      submitTestId="save-patient-button"
      testId="patient-edit-dialog"
    >
      <PetFields control={form.control} />
      {rootError && (
        <Alert severity="error" data-testid="patient-edit-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  );
}
