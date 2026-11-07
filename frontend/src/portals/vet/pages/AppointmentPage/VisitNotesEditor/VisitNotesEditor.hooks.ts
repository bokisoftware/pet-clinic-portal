import { useCallback, useRef } from 'react';
import { appendSpeech, useDictation } from '../../../../../lib/useDictation';
import type { Transcript } from '../../../../../lib/useDictation.types';

export function useNoteDictation(notes: string, setNotes: (notes: string) => void) {
  const base = useRef('');
  const dictation = useDictation(
    useCallback((transcript: Transcript) => setNotes(appendSpeech(base.current, transcript)), [setNotes]),
  );

  function toggle() {
    if (dictation.listening) {
      dictation.stop();
      return;
    }
    base.current = notes;
    dictation.start();
  }

  return { ...dictation, toggle };
}
