export type Props = {
  open: boolean;
  ownerName: string;
  link: string | null;
  pending: boolean;
  error: unknown;
  onClose: () => void;
  onCopied: () => void;
};
