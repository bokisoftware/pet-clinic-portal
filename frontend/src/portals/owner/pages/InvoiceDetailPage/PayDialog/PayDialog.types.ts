export type CardValues = { name: string; number: string; expiry: string; cvc: string };

export type Props = {
  open: boolean;
  amount: string;
  invoiceNumber: string;
  busy: boolean;
  error: unknown;
  onPay: () => void;
  onClose: () => void;
};
