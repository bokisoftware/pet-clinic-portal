import type { NoteFormat } from '../../../api/generated';

export type Props = {
  value: string;
  active: boolean;
  refine: (notes: string, format: NoteFormat) => Promise<string>;
  onStart: () => void;
  onAccept: (refined: string) => void;
  onClose: () => void;
};
