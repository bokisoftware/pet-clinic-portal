import type { FileResponse } from '../../api/generated/documents';

export type FileScope = { petId: string; appointmentId?: string | undefined };

export type Props = {
  scope: FileScope;
  title?: string | undefined;
  canDelete: (file: FileResponse) => boolean;
  testId?: string | undefined;
};
