import type { NoteFormat } from '../../api/generated';

export type Props = {
  source: string;
  refine: (notes: string, format: NoteFormat) => Promise<string>;
  onAccept: (refined: string) => void;
  onClose: () => void;
};

export type State =
  { status: 'loading' } | { status: 'ready'; text: string } | { status: 'error'; message: string };
