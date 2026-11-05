import './RefineAction.css';
import Button from '@mui/material/Button';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { RefineNotePanel } from '../../RefineNotePanel';
import type { Props } from './RefineAction.types';

export function RefineAction({ value, active, refine, onStart, onAccept, onClose }: Props) {
  if (active) return <RefineNotePanel refine={refine} onAccept={onAccept} onClose={onClose} />;
  return (
    <Button
      className="refine-action"
      size="small"
      startIcon={<AutoAwesomeIcon />}
      disabled={!value.trim()}
      onClick={() => {
        onStart();
        refine.start(value);
      }}
      data-testid="refine-with-ai-button"
    >
      Refine with AI
    </Button>
  );
}
