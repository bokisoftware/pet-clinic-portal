import './PatientFormDialog.css';
import { useEffect, useState, type FormEvent } from 'react';
import { Controller, useForm, type FieldValues, type Path, type UseFormReturn } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete, { createFilterOptions } from '@mui/material/Autocomplete';
import Divider from '@mui/material/Divider';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { errorMessage, fieldErrorsOf, SAVE_FAILED } from '../../../../api/client';
import type { AddClientBody, Client, Patient } from '../../../../api/generated/portal';
import { PetFields } from '../../../../components/PetFields';
import { FormSheet } from '../../../../components/FormSheet';
import { petFormValues, toPetInput, type PetFormValues } from '../../../../lib/petForm';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  addClientMutation,
  createPatientMutation,
  listClientsOptions,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';
import { bodyResolver } from '../../../../lib/bodyResolver';
import { zAddClientBody, zCreatePetBody } from '../../../../api/generated/portal/zod.gen';

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (patient: Patient) => void;
};

type NewClientOption = { newClient: true; inputValue: string };
type ClientOption = Client | NewClientOption;

const EMPTY_CLIENT: AddClientBody = { displayName: '', email: '', phone: '' };

const CLIENT_FIELDS: { name: keyof AddClientBody; label: string; type: string; testId: string }[] = [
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

function applyFieldErrors<T extends FieldValues>(form: UseFormReturn<T>, err: unknown): boolean {
  const values = form.getValues();
  const details = fieldErrorsOf(err).filter((d) => d.path in values);
  for (const d of details) form.setError(d.path as Path<T>, { message: d.message });
  return details.length > 0;
}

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
  const [rootError, setRootError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    petForm.reset(petFormValues());
    clientForm.reset(EMPTY_CLIENT);
    setClient(null);
    setClientError(undefined);
    setRootError(undefined);
  }, [open, petForm, clientForm]);

  async function ownerIdFor(option: ClientOption): Promise<string | undefined> {
    if (!isNew(option)) return option.id;
    try {
      const created = await createClient.mutateAsync({ body: clientForm.getValues() });
      setClient(created);
      return created.id;
    } catch (err) {
      if (!applyFieldErrors(clientForm, err))
        setRootError(errorMessage(err, 'The client could not be added. Try again.'));
      return undefined;
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRootError(undefined);
    setClientError(client ? undefined : 'Choose a client or add a new one');
    const [petValid, clientValid] = await Promise.all([
      petForm.trigger(),
      isNew(client) ? clientForm.trigger() : Promise.resolve(client !== null),
    ]);
    if (!petValid || !clientValid || !client) return;
    setSubmitting(true);
    try {
      const ownerId = await ownerIdFor(client);
      if (!ownerId) return;
      onCreated(await createPatient.mutateAsync({ body: { ownerId, ...toPetInput(petForm.getValues()) } }));
    } catch (err) {
      if (!applyFieldErrors(petForm, err)) setRootError(errorMessage(err, SAVE_FAILED));
    } finally {
      setSubmitting(false);
    }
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
      submitting={submitting}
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
        isOptionEqualToValue={(a, b) => (isNew(a) ? isNew(b) : !isNew(b) && a.id === b.id)}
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
        CLIENT_FIELDS.map((f) => (
          <Controller
            key={f.name}
            name={f.name}
            control={clientForm.control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label={f.label}
                type={f.type}
                fullWidth
                error={fieldState.invalid}
                helperText={fieldState.error?.message}
                slotProps={{ htmlInput: { 'data-testid': f.testId } }}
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
