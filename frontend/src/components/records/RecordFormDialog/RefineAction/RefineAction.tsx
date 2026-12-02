import SparkIcon from '@mui/icons-material/AutoAwesomeOutlined';
import { useAiFeature } from '../../../../hooks/useAiFeature';
import './RefineAction.css';
import Button from '@mui/material/Button';
import { RefineNotePanel } from '../../RefineNotePanel';
import type { RefineNotes } from '../../../../hooks/useRefineNotes';

export type Props = {
  value: string;
  active: boolean;
  refine: RefineNotes;
  onStart: () => void;
  onAccept: (refined: string) => void;
  onClose: () => void;
};

export function RefineAction({ value, active, refine, onStart, onAccept, onClose }: Props) {
  const on = useAiFeature('visit_notes');
  if (active) return <RefineNotePanel refine={refine} onAccept={onAccept} onClose={onClose} />;
  if (!on) return null;
  return (
    <span className="refine-action">
      <Button
        startIcon={<SparkIcon />}
        size="small"
        disabled={!value.trim()}
        onClick={() => {
          onStart();
          refine.start(value);
        }}
        data-testid="refine-with-ai-button"
      >
        Refine notes
      </Button>
    </span>
  );
}
