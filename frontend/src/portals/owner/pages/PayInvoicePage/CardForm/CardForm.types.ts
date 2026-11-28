export type CardValues = { name: string; number: string; expiry: string; cvc: string };

export type Props = {
  amount: string;
  busy: boolean;
  error: unknown;
  onPay: (card: CardValues) => void;
};
