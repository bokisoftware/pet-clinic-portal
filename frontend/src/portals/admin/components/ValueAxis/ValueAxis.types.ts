export type Props = {
  values: number[];
  width: number;
  y: (value: number) => number;
  format: (value: number) => string;
};
