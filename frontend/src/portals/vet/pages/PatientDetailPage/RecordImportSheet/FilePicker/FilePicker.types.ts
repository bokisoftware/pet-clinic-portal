export type Props = {
  file: File | null;
  busy: boolean;
  offerSample: boolean;
  onPick: (file: File | undefined) => void;
  onSample: () => void;
};
