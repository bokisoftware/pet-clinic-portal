import type { FileResponse } from '../../../../api/generated';

export type Props = {
  file: FileResponse;
  onOpen: () => void;
  onDelete?: (() => void) | undefined;
};
