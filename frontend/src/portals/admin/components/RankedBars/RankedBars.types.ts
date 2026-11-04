export type RankedItem = { key: string; label: string; count: number; share: number };

export type Props = {
  items: RankedItem[];
  label: string;
  testId: string;
  formatShare: (share: number) => string;
};
