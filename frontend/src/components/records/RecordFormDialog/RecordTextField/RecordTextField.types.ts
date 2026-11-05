import type { RecordControl, TextFieldName } from '../RecordFormDialog.types';

export type Props = {
  control: RecordControl;
  name: TextFieldName;
  label: string;
  testId: string;
  type?: 'text' | 'number' | 'date' | 'datetime-local';
  step?: string;
  min?: string;
};
