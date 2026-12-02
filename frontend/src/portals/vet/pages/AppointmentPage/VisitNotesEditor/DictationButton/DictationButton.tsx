import './DictationButton.css';
import Button from '@mui/material/Button';
import MicIcon from '@mui/icons-material/Mic';
import StopIcon from '@mui/icons-material/Stop';
import clsx from 'clsx';
import type { useNoteDictation } from '../VisitNotesEditor';

export type Props = { dictation: ReturnType<typeof useNoteDictation> };

export function DictationButton({ dictation }: Props) {
  if (!dictation.supported) return null;
  return (
    <Button
      className={clsx('dictation-button', { listening: dictation.listening })}
      startIcon={dictation.listening ? <StopIcon /> : <MicIcon className="mic" />}
      onClick={dictation.toggle}
      aria-pressed={dictation.listening}
      data-testid="dictate-button"
    >
      {dictation.listening ? 'Listening' : 'Dictate'}
    </Button>
  );
}
