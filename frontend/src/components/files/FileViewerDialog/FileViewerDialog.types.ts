import type { FileKind } from '../../../api/generated';

export type ViewerContent = {
  data: Blob | undefined;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
};

export type Props = {
  open: boolean;
  title: string;
  subtitle?: string | undefined;
  kind: Extract<FileKind, 'image' | 'pdf'>;
  content: ViewerContent;
  filename: string;
  onClose: () => void;
};
