import type { NoteFormat } from '../api/generated';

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
