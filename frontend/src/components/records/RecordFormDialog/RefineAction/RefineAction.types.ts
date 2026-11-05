import type { RefineNotes } from '../../../../lib/useRefineNotes.types';

export type Props = {
  value: string;
  active: boolean;
  refine: RefineNotes;
  onStart: () => void;
  onAccept: (refined: string) => void;
  onClose: () => void;
};
