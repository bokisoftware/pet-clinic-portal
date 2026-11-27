import { useQuery } from '@tanstack/react-query';
import type { FileResponse } from '../../../api/generated';
import {
  getFileContentOptions,
  getFilePreviewOptions,
  listAppointmentFilesOptions,
  listPetFilesOptions,
} from '../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../api/queryClient';
import { useSheetFor } from '../../../lib/useSheet';
import type { FileScope } from './FileGallery.types';

export function useScopeFiles(scope: FileScope) {
  const petFiles = useQuery({
    ...listPetFilesOptions({ path: { pet_id: scope.petId } }),
    enabled: !scope.appointmentId,
  });
  const visitFiles = useQuery({
    ...listAppointmentFilesOptions({ path: { appointment_id: scope.appointmentId ?? '' } }),
    enabled: Boolean(scope.appointmentId),
  });
  return scope.appointmentId ? visitFiles : petFiles;
}

export function useFileViewer() {
  const viewer = useSheetFor<FileResponse>();
  const viewing = viewer.value;
  const fileId = { path: { file_id: viewing?.id ?? '' } };
  const usesPreview = viewing !== null && viewing.kind !== 'pdf' && viewing.hasPreview;
  const preview = useQuery({
    ...getFilePreviewOptions(fileId),
    enabled: viewer.open && usesPreview,
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
  });
  const original = useQuery({
    ...getFileContentOptions(fileId),
    enabled: viewer.open && viewing !== null && !usesPreview,
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
  });
  return { viewer, viewing, content: usesPreview ? preview : original };
}
