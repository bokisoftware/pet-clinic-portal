export type Props = {
  open: boolean;
  ownerId: string;
  ownerName: string;
  onClose: () => void;
  onCopied: () => void;
};
