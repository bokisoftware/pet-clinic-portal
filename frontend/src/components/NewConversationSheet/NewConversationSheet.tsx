import './NewConversationSheet.css';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import { startConversationMutation } from '../../api/generated/portal/@tanstack/react-query.gen';
import type { ConversationDetail } from '../../api/generated/portal';
import { applyServerErrors } from '../../lib/saveBarForm';
import { FormSheet } from '../FormSheet';
import { bodyResolver } from '../../lib/bodyResolver';
import { zStartConversationBody } from '../../api/generated/portal/zod.gen';
import { type StartConversationBody } from '../../api/generated/portal';

type Props = {
  open: boolean;
  title: string;
  pets: { id: string; name: string }[];
  petId?: string | undefined;
  ownerId?: string | undefined;
  onClose: () => void;
  onStarted: (detail: ConversationDetail) => void;
};

type Values = { subject: string; petId: string; body: string };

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

  useEffect(() => {
    if (open) form.reset({ subject: '', petId: petId ?? '', body: '' });
  }, [open, petId, form]);

  async function submit(values: Values) {
    try {
      const detail = await start.mutateAsync({ body: toBody(values) });
      onStarted(detail);
    } catch (err) {
      applyServerErrors(form, err);
    }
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
      submitting={form.formState.isSubmitting}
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
              label="About"
              fullWidth
              slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
              data-testid="message-pet-select"
            >
              <MenuItem value="">No pet in particular</MenuItem>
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
