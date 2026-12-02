import { PickerField } from '../../../../../components/ui/PickerField';
import './SendPanel.css';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { formatDateTime } from '../../../../../utils/format';

export type SendMode = 'now' | 'later';

export type Props = {
  scheduledAt: string | null;
  mode: SendMode;
  onMode: (mode: SendMode) => void;
  when: string;
  onWhen: (when: string) => void;
  bounds: { min: string; max: string };
  whenError: string | undefined;
  busy: boolean;
  onSend: () => void;
  onCancel: () => void;
};

export function SendPanel({
  scheduledAt,
  mode,
  onMode,
  when,
  onWhen,
  bounds,
  whenError,
  busy,
  onSend,
  onCancel,
}: Props) {
  return (
    <Stack className="send-panel">
      {scheduledAt && (
        <Typography variant="body2" data-testid="campaign-scheduled-at">
          Scheduled for {formatDateTime(scheduledAt)}
        </Typography>
      )}
      <RadioGroup
        row
        value={mode}
        onChange={(event) => onMode(event.target.value === 'later' ? 'later' : 'now')}
        aria-label="When to send"
        className="modes"
      >
        <FormControlLabel
          value="now"
          control={<Radio size="small" />}
          label="Now"
          data-testid="send-mode-now"
        />
        <FormControlLabel
          value="later"
          control={<Radio size="small" />}
          label="Later"
          data-testid="send-mode-later"
        />
      </RadioGroup>
      {mode === 'later' && (
        <PickerField
          kind="datetime"
          label="Send at"
          value={when}
          onChange={onWhen}
          error={whenError !== undefined}
          helperText={whenError}
          min={bounds.min}
          max={bounds.max}
          testId="send-at-input"
        />
      )}
      <Stack direction="row" className="actions">
        <Button color="error" onClick={onCancel} disabled={busy} data-testid="cancel-campaign-button">
          Cancel campaign
        </Button>
        <Button variant="contained" onClick={onSend} disabled={busy} data-testid="send-campaign-button">
          {mode === 'later' ? 'Schedule' : 'Send now'}
        </Button>
      </Stack>
    </Stack>
  );
}
