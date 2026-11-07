import type { ScheduleChange, View } from '../SchedulePage.types';

export type Props = {
  view: View;
  date: string;
  days: string[];
  today: string;
  onChange: (changes: ScheduleChange) => void;
};
