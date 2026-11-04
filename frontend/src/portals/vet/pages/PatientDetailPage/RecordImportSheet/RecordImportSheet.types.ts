import type { RecordCandidate } from '../../../lib/patientRecords.types';

export type Props = {
  open: boolean;
  petId: string;
  onClose: () => void;
  onImported: (count: number) => void;
};

export type Extraction = { candidates: RecordCandidate[]; dropped: number; truncated: boolean };
