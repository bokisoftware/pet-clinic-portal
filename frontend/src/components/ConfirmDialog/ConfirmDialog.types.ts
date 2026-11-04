export type Props = {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  busy?: boolean;
  tone?: 'error' | 'primary';
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
};
