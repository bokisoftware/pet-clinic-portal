export type Props = {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  busy?: boolean;
  error?: unknown;
  tone?: 'error' | 'primary';
  onConfirm: () => void;
  onClose: () => void;
};
