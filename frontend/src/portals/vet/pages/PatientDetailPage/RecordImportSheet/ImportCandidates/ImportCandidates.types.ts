import type { Extraction } from '../RecordImportSheet.types';

export type Props = {
  extraction: Extraction;
  selected: Set<number>;
  saved: Set<number>;
  disabled: boolean;
  onToggle: (index: number) => void;
};
