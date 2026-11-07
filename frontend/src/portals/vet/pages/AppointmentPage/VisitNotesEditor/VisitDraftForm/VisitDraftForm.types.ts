import type { Draft } from '../VisitNotesEditor.types';

export type Props = {
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
  canSave: boolean;
  onSave: () => void;
  onDiscard: () => void;
};
