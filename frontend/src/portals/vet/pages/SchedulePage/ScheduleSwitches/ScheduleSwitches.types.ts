import type { ScheduleChange, Scope, View } from '../SchedulePage.types';

export type Props = {
  scope: Scope;
  view: View;
  onNew: () => void;
  onChange: (changes: ScheduleChange) => void;
};
