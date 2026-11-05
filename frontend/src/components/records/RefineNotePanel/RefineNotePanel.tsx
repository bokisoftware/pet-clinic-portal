import './RefineNotePanel.css';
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
import { errorMessage } from '../../../api/problems';
import type { NoteFormat } from '../../../api/generated';
import type { Props } from './RefineNotePanel.types';

export function RefineNotePanel({ refine, onAccept, onClose }: Props) {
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
          value={refine.format}
          onChange={(_, value: NoteFormat | null) => value && refine.reformat(value)}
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
      {refine.pending && (
        <Stack className="loading" data-testid="refine-loading">
          <Skeleton variant="text" />
          <Skeleton variant="text" />
          <Skeleton variant="text" width="60%" />
        </Stack>
      )}
      {refine.error !== null && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={refine.retry}>
              Retry
            </Button>
          }
          data-testid="refine-error"
        >
          {errorMessage(refine.error, 'The notes could not be refined.')}
        </Alert>
      )}
      {refine.ready && (
        <TextField
          value={refine.text}
          onChange={(event) => refine.edit(event.target.value)}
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
          disabled={!refine.ready || !refine.text.trim()}
          onClick={() => onAccept(refine.text.trim())}
          data-testid="refine-accept"
        >
          Use refined
        </Button>
      </Stack>
    </Paper>
  );
}
