import './NewConversationSheet.css';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import { startConversationMutation } from '../../../api/generated/@tanstack/react-query.gen';
import { applyServerErrors } from '../../../lib/saveBarForm';
import { FormSheet } from '../../ui/FormSheet';
import { bodyResolver } from '../../../lib/bodyResolver';
import { zStartConversationBody } from '../../../api/generated/zod.gen';
import { type StartConversationBody } from '../../../api/generated';
import type { ConversationDetail } from '../../../api/generated';

export type Props = {
  open: boolean;
  title: string;
  pets: { id: string; name: string }[];
  petId?: string | undefined;
  ownerId?: string | undefined;
  onClose: () => void;
  onStarted: (detail: ConversationDetail) => void;
};

export type Values = { subject: string; petId: string; body: string };

export function NewConversationSheet({ open, title, pets, petId, ownerId, onClose, onStarted }: Props) {
  const start = useMutation(startConversationMutation());
  const form = useForm<Values>({
    defaultValues: { subject: '', petId: petId ?? '', body: '' },
    resolver: bodyResolver(zStartConversationBody, toBody),
  });
  const rootError = form.formState.errors.root?.message;

  function toBody(values: Values): StartConversationBody {
    return {
      subject: values.subject.trim(),
      body: values.body.trim(),
      ...(values.petId ? { petId: values.petId } : {}),
      ...(ownerId ? { ownerId } : {}),
    };
  }

  function submit(values: Values) {
    start.mutate(
      { body: toBody(values) },
      { onSuccess: onStarted, onError: (error) => applyServerErrors(form, error) },
    );
  }

  return (
    <FormSheet
      className="new-conversation-sheet"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      title={title}
      onSubmit={form.handleSubmit(submit)}
      submitLabel="Send"
      submitting={start.isPending}
      submitTestId="send-new-message-button"
      testId="new-conversation-sheet"
    >
      <Controller
        name="subject"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Subject"
            fullWidth
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'message-subject-input', maxLength: 160 } }}
          />
        )}
      />
      {pets.length > 0 && (
        <Controller
          name="petId"
          control={form.control}
          render={({ field }) => (
            <TextField
              {...field}
              select
              label="Pet"
              fullWidth
              slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
              data-testid="message-pet-select"
            >
              <MenuItem value="">None</MenuItem>
              {pets.map((pet) => (
                <MenuItem key={pet.id} value={pet.id}>
                  {pet.name}
                </MenuItem>
              ))}
            </TextField>
          )}
        />
      )}
      <Controller
        name="body"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Message"
            multiline
            minRows={4}
            fullWidth
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'message-body-input', maxLength: 5000 } }}
          />
        )}
      />
      {rootError && (
        <Alert severity="error" data-testid="new-conversation-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  );
}
