import './RefineNotePanel.css';
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { errorMessage } from '../../api/client';
import type { NoteFormat } from '../../api/generated/portal';

type Props = {
  source: string;
  refine: (notes: string, format: NoteFormat) => Promise<string>;
  onAccept: (refined: string) => void;
  onClose: () => void;
};

type State = { status: 'loading' } | { status: 'ready'; text: string } | { status: 'error'; message: string };

export function RefineNotePanel({ source, refine, onAccept, onClose }: Props) {
  const [format, setFormat] = useState<NoteFormat>('prose');
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setState({ status: 'loading' });
    refine(source, format).then(
      (text) => current && setState({ status: 'ready', text }),
      (err: unknown) =>
        current &&
        setState({
          status: 'error',
          message: errorMessage(err, 'The notes could not be refined.'),
        }),
    );
    return () => {
      current = false;
    };
  }, [source, format, refine, attempt]);

  return (
    <Paper variant="outlined" className="refine-note-panel" data-testid="refine-note-panel">
      <Stack direction="row" className="head">
        <Typography variant="subtitle2" className="title">
          <AutoAwesomeIcon className="ai-mark" fontSize="inherit" />
          Refined with AI
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={format}
          onChange={(_, value: NoteFormat | null) => value && setFormat(value)}
          aria-label="Note format"
        >
          <ToggleButton value="prose" data-testid="refine-format-prose">
            Prose
          </ToggleButton>
          <ToggleButton value="soap" data-testid="refine-format-soap">
            SOAP
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>
      {state.status === 'loading' && (
        <Stack className="loading" data-testid="refine-loading">
          <Skeleton variant="text" />
          <Skeleton variant="text" />
          <Skeleton variant="text" width="60%" />
        </Stack>
      )}
      {state.status === 'error' && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => setAttempt((n) => n + 1)}>
              Retry
            </Button>
          }
          data-testid="refine-error"
        >
          {state.message}
        </Alert>
      )}
      {state.status === 'ready' && (
        <TextField
          value={state.text}
          onChange={(event) => setState({ status: 'ready', text: event.target.value })}
          multiline
          minRows={3}
          fullWidth
          hiddenLabel
          slotProps={{ htmlInput: { 'aria-label': 'Refined note', 'data-testid': 'refined-note-input' } }}
        />
      )}
      <Stack direction="row" className="actions">
        <Button onClick={onClose} data-testid="refine-keep-mine">
          Keep mine
        </Button>
        <Button
          variant="contained"
          disabled={state.status !== 'ready' || !state.text.trim()}
          onClick={() => state.status === 'ready' && onAccept(state.text.trim())}
          data-testid="refine-accept"
        >
          Use refined
        </Button>
      </Stack>
    </Paper>
  );
}
