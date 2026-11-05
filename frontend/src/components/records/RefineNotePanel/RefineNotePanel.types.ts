import type { RefineNotes } from '../../../lib/useRefineNotes.types';

export type Props = {
  refine: RefineNotes;
  onAccept: (refined: string) => void;
  onClose: () => void;
};
