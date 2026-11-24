export type FilterOption = { value: string; label: string };

export type Props = {
  param: string;
  label: string;
  options: FilterOption[];
  allLabel?: string;
  fixed?: boolean;
  testId: string;
};
