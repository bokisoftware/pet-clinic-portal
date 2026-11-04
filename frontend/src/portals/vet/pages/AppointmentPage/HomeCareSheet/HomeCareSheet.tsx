import './HomeCareSheet.css';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { errorMessage, SAVE_FAILED } from '../../../../../api/client';
import type { Appointment } from '../../../../../api/generated/portal';
import { DemoWarning } from '../../../../../components/DemoWarning';
import { FormSheet } from '../../../../../components/FormSheet';
import { useMutation } from '@tanstack/react-query';
import {
  createRecordMutation,
  draftHomeCareMutation,
} from '../../../../../api/generated/portal/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../../api/queryClient';

type Props = { appointment: Appointment; open: boolean; onClose: () => void; onSent: () => void };

export const HOME_CARE_MAX_CHARS = 2000;

export function HomeCareSheet({ appointment, open, onClose, onSent }: Props) {
  const draft = useMutation({ ...draftHomeCareMutation(), meta: NO_REFRESH });
  const createRecord = useMutation(createRecordMutation());
  const appointmentId = appointment.id;
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const requestDraft = draft.mutate;
  const drafted = useRef(false);

  useEffect(() => {
    if (!open) {
      drafted.current = false;
      return;
    }
    if (drafted.current) return;
    drafted.current = true;
    setText('');
    setError(null);
    requestDraft({ path: { id: appointmentId } }, { onSuccess: (result) => setText(result.text) });
  }, [open, requestDraft, appointmentId]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    setError(null);
    try {
      const occurredAt = new Date(Math.min(Date.now(), Date.parse(appointment.startsAt))).toISOString();
      await createRecord.mutateAsync({
        path: { id: appointment.petId },
        body: { kind: 'note', occurredAt, data: { text: body } },
      });
      onSent();
    } catch (err) {
      setError(errorMessage(err, SAVE_FAILED));
    }
  }

  const drafting = draft.isPending;
  const tooLong = text.length > HOME_CARE_MAX_CHARS;

  return (
    <FormSheet
      open={open}
      title="Home-care instructions"
      onClose={onClose}
      onSubmit={(event) => void send(event)}
      submitLabel="Send to owner"
      submitting={drafting || createRecord.isPending || !text.trim() || tooLong}
      submitTestId="send-home-care-button"
      className="home-care-sheet"
      testId="home-care-sheet"
    >
      <Box className="body">
        <DemoWarning what="instructions are drafted by AI" />
        <Typography variant="body2" className="hint">
          Written for {appointment.ownerDisplayName} from the records of this visit. Check every medicine and
          dose, edit freely, then send. It lands in {appointment.petName}'s records as a note.
        </Typography>
        {drafting && (
          <Box className="drafting" data-testid="home-care-drafting">
            <CircularProgress size={20} />
            <Typography variant="body2">Reading the visit records</Typography>
          </Box>
        )}
        {draft.isError && (
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() =>
                  requestDraft({ path: { id: appointmentId } }, { onSuccess: (r) => setText(r.text) })
                }
              >
                Retry
              </Button>
            }
            data-testid="home-care-draft-error"
          >
            {errorMessage(draft.error, 'The draft could not be written. You can still write it yourself.')}
          </Alert>
        )}
        {!drafting && (
          <TextField
            label="Instructions for the owner"
            value={text}
            onChange={(event) => setText(event.target.value)}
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
        {error && (
          <Alert severity="error" onClose={() => setError(null)} data-testid="home-care-error">
            {error}
          </Alert>
        )}
      </Box>
    </FormSheet>
  );
}
