import type { FileResponse } from '../../api/generated/documents';

export type Props = {
  file: FileResponse;
  onOpen: () => void;
  onDelete?: (() => void) | undefined;
};
