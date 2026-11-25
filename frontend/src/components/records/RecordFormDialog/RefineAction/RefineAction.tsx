import { AiBadge } from '../../../../components/ai/AiBadge';
import { useAiFeature } from '../../../../lib/useAiFeature';
import './RefineAction.css';
import Button from '@mui/material/Button';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { RefineNotePanel } from '../../RefineNotePanel';
import type { Props } from './RefineAction.types';

export function RefineAction({ value, active, refine, onStart, onAccept, onClose }: Props) {
  const on = useAiFeature('visit_notes');
  if (active) return <RefineNotePanel refine={refine} onAccept={onAccept} onClose={onClose} />;
  if (!on) return null;
  return (
    <span className="refine-action">
      <Button
        size="small"
        startIcon={<AutoAwesomeIcon />}
        disabled={!value.trim()}
        onClick={() => {
          onStart();
          refine.start(value);
        }}
        data-testid="refine-with-ai-button"
      >
        Refine notes
      </Button>
      <AiBadge feature="visit_notes" />
    </span>
  );
}
