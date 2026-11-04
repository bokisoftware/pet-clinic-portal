export type Props = {
  open: boolean;
  amount: string;
  busy: boolean;
  onPay: () => Promise<void>;
  onClose: () => void;
};
