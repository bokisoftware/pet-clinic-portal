import type { PatientOwner } from '../../../../../api/generated';

export type Props = {
  anchor: HTMLElement | null;
  owner: PatientOwner;
  onClose: () => void;
  onImport: () => void;
  onMessage: () => void;
  onInvite: () => void;
  archived: boolean;
  onArchive: () => void;
};
