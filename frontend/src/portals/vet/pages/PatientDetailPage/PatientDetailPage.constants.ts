import type { TabItem } from '../../../../components/ui/TabBar/TabBar.types';
import type { PatientTab } from './PatientDetailPage.types';
import type { Patient } from '../../../../api/generated';

export const TABS: readonly TabItem<PatientTab>[] = [
  { value: 'overview', label: 'Overview', testId: 'tab-overview' },
  { value: 'records', label: 'Records', testId: 'tab-records' },
  { value: 'appointments', label: 'Appointments', testId: 'tab-appointments' },
  { value: 'invoices', label: 'Invoices', testId: 'tab-invoices' },
  { value: 'files', label: 'Files', testId: 'tab-files' },
];

export const SPECIES_LABEL: Record<Patient['pet']['species'], string> = {
  dog: 'Dog',
  cat: 'Cat',
  rabbit: 'Rabbit',
  bird: 'Bird',
  reptile: 'Reptile',
  other: 'Other',
};
