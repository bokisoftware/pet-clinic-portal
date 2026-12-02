import './HomeCareSheet.css';
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { errorMessage, SAVE_FAILED } from '../../../../../api/problems';
import { FormSheet } from '../../../../../components/ui/FormSheet';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  createRecordMutation,
  draftHomeCareOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../../api/queryClient';
import type { Appointment } from '../../../../../api/generated';
import { zNoteData } from '../../../../../api/generated/zod.gen';

const HOME_CARE_MAX_CHARS = zNoteData.shape.text.maxLength ?? 0;

export type Props = { appointment: Appointment; open: boolean; onClose: () => void; onSent: () => void };

export function HomeCareSheet({ appointment, open, onClose, onSent }: Props) {
  const draft = useQuery({
    ...draftHomeCareOptions({ path: { id: appointment.id } }),
    enabled: open,
    retry: false,
    meta: MANUAL_REFRESH,
  });
  const createRecord = useMutation(createRecordMutation());
  const [edited, setEdited] = useState<string | null>(null);
  const text = edited ?? draft.data?.text ?? '';

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    const occurredAt = new Date(Math.min(Date.now(), Date.parse(appointment.startsAt))).toISOString();
    createRecord.mutate(
      {
        path: { id: appointment.petId },
        body: { kind: 'note', occurredAt, data: { text: body, shared: true } },
      },
      { onSuccess: onSent },
    );
  }

  const drafting = draft.isFetching;
  const tooLong = text.length > HOME_CARE_MAX_CHARS;

  return (
    <FormSheet
      open={open}
      title="Home-care instructions"
      onClose={onClose}
      onSubmit={send}
      submitLabel="Send to owner"
      submitting={drafting || createRecord.isPending || !text.trim() || tooLong}
      submitTestId="send-home-care-button"
      className="home-care-sheet"
      testId="home-care-sheet"
    >
      <Box className="body">
        <Typography variant="body2" className="hint">
          Drafted from this visit's records for {appointment.ownerDisplayName}. Check every medicine and dose
          before you send. It is saved to {appointment.petName}'s records as a note.
        </Typography>
        {drafting && (
          <Box className="drafting" data-testid="home-care-drafting">
            <CircularProgress size={20} />
            <Typography variant="body2">Drafting instructions…</Typography>
          </Box>
        )}
        {draft.isError && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void draft.refetch()}>
                Retry
              </Button>
            }
            data-testid="home-care-draft-error"
          >
            {errorMessage(
              draft.error,
              'The instructions could not be written. Try again, or write them yourself.',
            )}
          </Alert>
        )}
        {!drafting && (
          <TextField
            label="Instructions for the owner"
            value={text}
            onChange={(event) => setEdited(event.target.value)}
            multiline
            minRows={10}
            fullWidth
            className="text"
            error={tooLong}
            helperText={
              tooLong
                ? `Keep it under ${HOME_CARE_MAX_CHARS} characters`
                : `${text.length} / ${HOME_CARE_MAX_CHARS}`
            }
            slotProps={{ htmlInput: { 'data-testid': 'home-care-text-input' } }}
          />
        )}
        {createRecord.isError && (
          <Alert severity="error" onClose={createRecord.reset} data-testid="home-care-error">
            {errorMessage(createRecord.error, SAVE_FAILED)}
          </Alert>
        )}
      </Box>
    </FormSheet>
  );
}
