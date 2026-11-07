export type Props = {
  ticks: number[];
  from: number;
  to: number;
  y: (kg: number) => number;
  decimals: number;
};
