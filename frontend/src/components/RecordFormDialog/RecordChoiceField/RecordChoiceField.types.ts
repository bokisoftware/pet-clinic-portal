import type { ChoiceField, ChoiceOption, RecordControl } from '../RecordFormDialog.types';

export type Props = {
  control: RecordControl;
  name: ChoiceField;
  label: string;
  testId: string;
  options: readonly ChoiceOption[];
};
