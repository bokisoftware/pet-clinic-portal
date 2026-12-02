import './PetFormDialog.css';
import { useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import { useMutation } from '@tanstack/react-query';
import { createPetMutation, updatePetMutation } from '../../../../api/generated/@tanstack/react-query.gen';
import { applyServerErrors } from '../../../../lib/saveBarForm';
import { petFormValues, toPetInput } from '../../../../utils/petForm';
import type { PetFormValues } from '../../../../utils/petForm';
import { FormSheet } from '../../../../components/ui/FormSheet';
import { PetFields } from '../../../../components/pets/PetFields';
import { bodyResolver } from '../../../../lib/bodyResolver';
import { zCreatePetBody } from '../../../../api/generated/zod.gen';
import type { Pet } from '../../../../api/generated';

export type Props = {
  open: boolean;
  pet?: Pet;
  onClose: () => void;
};

export function PetFormDialog({ open, pet, onClose }: Props) {
  const create = useMutation(createPetMutation());
  const update = useMutation(updatePetMutation());
  const form = useForm<PetFormValues>({
    defaultValues: petFormValues(pet),
    resolver: bodyResolver(zCreatePetBody, toPetInput),
  });
  const rootError = form.formState.errors.root?.message;
  const onError = (err: unknown) => applyServerErrors(form, err);

  function submit(values: PetFormValues) {
    const body = toPetInput(values);
    if (pet)
      update.mutate({ path: { id: pet.id }, body: { name: body.name } }, { onSuccess: onClose, onError });
    else
      create.mutate(
        { body: { name: body.name, species: body.species, sex: 'unknown', breed: body.breed ?? null } },
        { onSuccess: onClose, onError },
      );
  }

  return (
    <FormSheet
      className="pet-form-dialog"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      title={pet ? `Rename ${pet.name}` : 'Add a pet'}
      onSubmit={form.handleSubmit(submit)}
      submitLabel={pet ? 'Save' : 'Add pet'}
      submitting={create.isPending || update.isPending}
      submitTestId="save-pet-button"
      testId="pet-form-dialog"
    >
      <PetFields control={form.control} nameOnly={pet !== undefined} basics />
      {rootError && (
        <Alert severity="error" data-testid="pet-form-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  );
}
