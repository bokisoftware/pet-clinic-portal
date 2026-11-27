import type { Patient } from '../../../../../api/generated';
import type { PatientQueries, PatientTab } from '../PatientDetailPage.types';

export type Props = {
  tab: PatientTab;
  petId: string;
  patient: Patient;
  queries: PatientQueries;
  timeZone: string | undefined;
  onEdit: () => void;
};
