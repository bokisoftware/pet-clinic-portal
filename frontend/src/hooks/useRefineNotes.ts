import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { NoteFormat } from '../api/generated';
import { refineNotesMutation } from '../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../api/queryClient';

export type RefineNotes = {
  format: NoteFormat;
  text: string;
  pending: boolean;
  error: unknown;
  ready: boolean;
  start: (notes: string) => void;
  reformat: (format: NoteFormat) => void;
  retry: () => void;
  edit: (text: string) => void;
};

export function useRefineNotes(petId: string): RefineNotes {
  const mutation = useMutation({ ...refineNotesMutation(), meta: NO_REFRESH });
  const [source, setSource] = useState('');
  const [format, setFormat] = useState<NoteFormat>('prose');
  const [text, setText] = useState('');

  function run(notes: string, nextFormat: NoteFormat) {
    setSource(notes);
    setFormat(nextFormat);
    setText('');
    mutation.mutate(
      { path: { id: petId }, body: { notes, format: nextFormat } },
      { onSuccess: (result) => setText(result.refined) },
    );
  }

  return {
    format,
    text,
    pending: mutation.isPending,
    error: mutation.isError ? mutation.error : null,
    ready: mutation.isSuccess,
    start: (notes) => run(notes, 'prose'),
    reformat: (next) => run(source, next),
    retry: () => run(source, format),
    edit: setText,
  };
}
