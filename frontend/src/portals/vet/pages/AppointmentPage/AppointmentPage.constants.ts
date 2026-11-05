import type { TabItem } from '../../../../components/ui/TabBar/TabBar.types';
import type { AppointmentTab } from './AppointmentPage.types';

export const BRIEF_TAB: TabItem<AppointmentTab> = { value: 'brief', label: 'Brief', testId: 'tab-brief' };

export const NOTES_TAB: TabItem<AppointmentTab> = {
  value: 'visit-notes',
  label: 'Visit notes',
  testId: 'tab-visit-notes',
};

export const INVOICE_TAB: TabItem<AppointmentTab> = {
  value: 'invoice',
  label: 'Invoice',
  testId: 'tab-invoice',
};

export const FILES_TAB: TabItem<AppointmentTab> = { value: 'files', label: 'Files', testId: 'tab-files' };
