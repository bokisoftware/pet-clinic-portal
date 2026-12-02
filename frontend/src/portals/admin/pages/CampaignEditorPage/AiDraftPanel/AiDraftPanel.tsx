import SparkIcon from '@mui/icons-material/AutoAwesomeOutlined';
import './AiDraftPanel.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { MAX_GOAL_LENGTH } from '../CampaignEditorPage';

export type Props = {
  goal: string;
  onGoal: (goal: string) => void;
  onDraft: () => void;
  drafting: boolean;
  error: string | null;
};

export function AiDraftPanel({ goal, onGoal, onDraft, drafting, error }: Props) {
  return (
    <Stack className="ai-draft-panel">
      <Stack direction="row" className="row">
        <TextField
          className="goal"
          label="Goal"
          placeholder="Remind owners whose vaccination is due"
          value={goal}
          onChange={(event) => onGoal(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && goal.trim() && !drafting) {
              event.preventDefault();
              onDraft();
            }
          }}
          fullWidth
          slotProps={{ htmlInput: { maxLength: MAX_GOAL_LENGTH, 'data-testid': 'campaign-goal-input' } }}
        />
        <Button
          startIcon={<SparkIcon />}
          className="draft"
          onClick={onDraft}
          disabled={!goal.trim() || drafting}
          data-testid="campaign-draft-button"
        >
          {drafting ? 'Drafting…' : 'Draft'}
        </Button>
      </Stack>
      {error && (
        <Alert severity="error" data-testid="campaign-draft-error">
          {error}
        </Alert>
      )}
    </Stack>
  );
}
