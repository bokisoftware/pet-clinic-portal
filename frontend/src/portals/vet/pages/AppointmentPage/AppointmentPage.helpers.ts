import type { Appointment } from '../../../../api/generated';
import type { TabItem } from '../../../../components/ui/TabBar/TabBar.types';
import type { AppointmentTab } from './AppointmentPage.types';
import { BRIEF_TAB, NOTES_TAB, INVOICE_TAB, FILES_TAB } from './AppointmentPage.constants';

export function tabsFor(
  appointment: Appointment | undefined,
  isAssigned: boolean,
): TabItem<AppointmentTab>[] {
  const tabs = [BRIEF_TAB];
  if (!appointment) return tabs;
  const visited = appointment.status === 'confirmed' || appointment.status === 'completed';
  if (visited && isAssigned) tabs.push(NOTES_TAB);
  if (appointment.status === 'completed' || appointment.status === 'no_show') tabs.push(INVOICE_TAB);
  tabs.push(FILES_TAB);
  return tabs;
}
