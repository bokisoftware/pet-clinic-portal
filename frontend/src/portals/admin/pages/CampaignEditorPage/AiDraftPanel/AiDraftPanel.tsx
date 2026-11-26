import { AiBadge } from '../../../../../components/ui/AiBadge';
import './AiDraftPanel.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { DemoWarning } from '../../../../../components/ui/DemoWarning';
import { MAX_GOAL_LENGTH } from '../CampaignEditorPage.constants';
import type { Props } from './AiDraftPanel.types';

export function AiDraftPanel({ goal, onGoal, onDraft, drafting, error }: Props) {
  return (
    <Stack className="ai-draft-panel">
      <DemoWarning what="the draft is written by AI" />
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
          className="draft"
          onClick={onDraft}
          disabled={!goal.trim() || drafting}
          data-testid="campaign-draft-button"
        >
          {drafting ? 'Drafting…' : 'Draft'}
        </Button>
        <AiBadge feature="campaign_drafts" />
      </Stack>
      {error && (
        <Alert severity="error" data-testid="campaign-draft-error">
          {error}
        </Alert>
      )}
    </Stack>
  );
}
