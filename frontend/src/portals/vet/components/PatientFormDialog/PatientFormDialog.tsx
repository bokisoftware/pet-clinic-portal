import './PatientFormDialog.css';
import { useState, type FormEvent } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Divider from '@mui/material/Divider';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { SAVE_FAILED } from '../../../../api/problems';
import type { AddClientBody } from '../../../../api/generated';
import { PetFields } from '../../../../components/pets/PetFields';
import { FormSheet } from '../../../../components/ui/FormSheet';
import { petFormValues, toPetInput } from '../../../../utils/petForm';
import type { PetFormValues } from '../../../../utils/petForm';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  addClientMutation,
  createPatientMutation,
  listClientsOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { bodyResolver } from '../../../../lib/bodyResolver';
import { zAddClientBody, zCreatePetBody } from '../../../../api/generated/zod.gen';
import type { Client, Patient } from '../../../../api/generated';
import { createFilterOptions } from '@mui/material/Autocomplete';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { isFormPath } from '../../../../lib/formPaths';
import { errorMessage, fieldErrorsOf } from '../../../../api/problems';

const EMPTY_CLIENT: AddClientBody = { displayName: '', email: '', phone: '' };

const CLIENT_FIELDS: ClientField[] = [
  { name: 'displayName', label: 'Client name', type: 'text', testId: 'client-name-input' },
  { name: 'email', label: 'Email', type: 'email', testId: 'client-email-input' },
  { name: 'phone', label: 'Phone', type: 'tel', testId: 'client-phone-input' },
];

const filterClients = createFilterOptions<ClientOption>({
  stringify: (option) =>
    'newClient' in option ? '' : `${option.displayName} ${option.email} ${option.phone}`,
});

function isNew(option: ClientOption | null): option is NewClientOption {
  return option !== null && 'newClient' in option;
}

function placedErrors<T extends FieldValues>(form: UseFormReturn<T>, err: unknown) {
  const values = form.getValues();
  return fieldErrorsOf(err).filter((detail) => isFormPath(values, detail.path));
}

function applyFieldErrors<T extends FieldValues>(form: UseFormReturn<T>, err: unknown): void {
  const values = form.getValues();
  for (const detail of fieldErrorsOf(err))
    if (isFormPath(values, detail.path)) form.setError(detail.path, { message: detail.message });
}

function unplacedMessage<T extends FieldValues>(
  err: unknown,
  form: UseFormReturn<T>,
  fallback: string,
): string | undefined {
  if (!err || placedErrors(form, err).length > 0) return undefined;
  return errorMessage(err, fallback);
}

export type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (patient: Patient) => void;
};

export type NewClientOption = { newClient: true; inputValue: string };

export type ClientOption = Client | NewClientOption;

type ClientField = { name: keyof AddClientBody; label: string; type: string; testId: string };

export function PatientFormDialog({ open, onClose, onCreated }: Props) {
  const clients = useQuery({ ...listClientsOptions(), enabled: open });
  const createClient = useMutation(addClientMutation());
  const createPatient = useMutation(createPatientMutation());
  const petForm = useForm<PetFormValues>({
    defaultValues: petFormValues(),
    resolver: bodyResolver(zCreatePetBody, toPetInput),
  });
  const clientForm = useForm<AddClientBody>({
    defaultValues: EMPTY_CLIENT,
    resolver: bodyResolver(zAddClientBody),
  });
  const [client, setClient] = useState<ClientOption | null>(null);
  const [clientError, setClientError] = useState<string | undefined>();
  const rootError =
    unplacedMessage(createClient.error, clientForm, 'The client could not be added. Try again.') ??
    unplacedMessage(createPatient.error, petForm, SAVE_FAILED);

  function createPet(ownerId: string) {
    createPatient.mutate(
      { body: { ownerId, ...toPetInput(petForm.getValues()) } },
      { onSuccess: onCreated, onError: (error) => applyFieldErrors(petForm, error) },
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setClientError(client ? undefined : 'Choose a client or add a new one');
    const [petValid, clientValid] = await Promise.all([
      petForm.trigger(),
      isNew(client) ? clientForm.trigger() : Promise.resolve(client !== null),
    ]);
    if (!petValid || !clientValid || !client) return;
    createClient.reset();
    createPatient.reset();
    if (!isNew(client)) {
      createPet(client.id);
      return;
    }
    createClient.mutate(
      { body: clientForm.getValues() },
      {
        onSuccess: (created) => {
          setClient(created);
          createPet(created.id);
        },
        onError: (error) => applyFieldErrors(clientForm, error),
      },
    );
  }

  return (
    <FormSheet
      className="patient-form-dialog"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      title="Add a patient"
      onSubmit={(event) => void submit(event)}
      submitLabel="Add patient"
      submitting={createClient.isPending || createPatient.isPending}
      submitTestId="save-patient-button"
      testId="patient-form-dialog"
    >
      <Autocomplete<ClientOption>
        options={clients.data ?? []}
        value={client}
        loading={clients.isPending}
        slotProps={{ popper: { className: 'patient-form-dialog' } }}
        filterOptions={(options, state) => [
          ...filterClients(options, state),
          { newClient: true, inputValue: state.inputValue },
        ]}
        getOptionLabel={(option) => (isNew(option) ? 'New client' : option.displayName)}
        getOptionKey={(option) => (isNew(option) ? 'new-client' : option.id)}
        isOptionEqualToValue={(option, value) =>
          isNew(option) ? isNew(value) : !isNew(value) && option.id === value.id
        }
        onChange={(_, value) => {
          setClient(value);
          setClientError(undefined);
          if (isNew(value)) clientForm.reset({ ...EMPTY_CLIENT, displayName: value.inputValue.trim() });
        }}
        renderOption={({ key, ...props }, option) => (
          <li key={key} {...props} data-testid={isNew(option) ? 'new-client-option' : 'client-option'}>
            {isNew(option) ? (
              <Typography variant="body2" className="new-client">
                {option.inputValue.trim()
                  ? `Add "${option.inputValue.trim()}" as a new client`
                  : 'Add a new client'}
              </Typography>
            ) : (
              <span className="client-option">
                <Typography variant="body2">{option.displayName}</Typography>
                <Typography variant="caption" className="contact">
                  {option.phone} · {option.email}
                </Typography>
              </span>
            )}
          </li>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Client"
            error={Boolean(clientError)}
            helperText={clientError}
            slotProps={{ htmlInput: { ...params.inputProps, 'data-testid': 'client-input' } }}
          />
        )}
      />
      {isNew(client) &&
        CLIENT_FIELDS.map((spec) => (
          <Controller
            key={spec.name}
            name={spec.name}
            control={clientForm.control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label={spec.label}
                type={spec.type}
                fullWidth
                error={fieldState.invalid}
                helperText={fieldState.error?.message}
                slotProps={{ htmlInput: { 'data-testid': spec.testId } }}
              />
            )}
          />
        ))}
      <Divider className="divider" />
      <PetFields control={petForm.control} />
      {rootError && (
        <Alert severity="error" data-testid="patient-form-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  );
}
