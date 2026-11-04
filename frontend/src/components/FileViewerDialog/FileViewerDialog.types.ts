import { type FileKind } from '../../api/generated/documents';
export type Props = {
  open: boolean;
  title: string;
  subtitle?: string | undefined;
  kind: Extract<FileKind, 'image' | 'pdf'>;
  load: () => Promise<string>;
  filename: string;
  onClose: () => void;
};
