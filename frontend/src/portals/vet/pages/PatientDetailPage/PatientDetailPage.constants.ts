import type { TabItem } from '../../../../components/ui/TabBar/TabBar.types';
import type { PatientTab } from './PatientDetailPage.types';

export const TABS: readonly TabItem<PatientTab>[] = [
  { value: 'overview', label: 'Overview', testId: 'tab-overview' },
  { value: 'records', label: 'Records', testId: 'tab-records' },
  { value: 'appointments', label: 'Appointments', testId: 'tab-appointments' },
  { value: 'invoices', label: 'Invoices', testId: 'tab-invoices' },
  { value: 'files', label: 'Files', testId: 'tab-files' },
  { value: 'about', label: 'About', testId: 'tab-about' },
];
