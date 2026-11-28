export type DateRange = { from: string | null; to: string | null };

export type Props = DateRange & {
  max?: string | undefined;
  onChange: (next: DateRange) => void;
  testId: string;
};
