import './MessageEditor.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';

export type Props = {
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
};

export function MessageEditor({ value, busy, onChange, onCancel, onSave }: Props) {
  return (
    <div className="message-editor">
      <TextField
        value={value}
        onChange={(event) => onChange(event.target.value)}
        multiline
        autoFocus
        hiddenLabel
        slotProps={{ htmlInput: { 'aria-label': 'Edit message', 'data-testid': 'edit-message-input' } }}
      />
      <Stack direction="row" className="actions">
        <Button size="small" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          size="small"
          variant="contained"
          disabled={busy}
          onClick={onSave}
          data-testid="save-message-button"
        >
          Save
        </Button>
      </Stack>
    </div>
  );
}
