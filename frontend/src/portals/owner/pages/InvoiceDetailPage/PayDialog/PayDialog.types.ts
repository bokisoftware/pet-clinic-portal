export type Props = {
  open: boolean;
  amount: string;
  busy: boolean;
  error: unknown;
  onPay: () => void;
  onClose: () => void;
};
