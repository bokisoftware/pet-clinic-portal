import type { FileResponse } from '../../../api/generated';

export function dicomSubtitle(file: FileResponse): string | undefined {
  if (!file.dicom) return undefined;
  return [file.dicom.modality, file.dicom.bodyPart, file.dicom.studyDate].filter(Boolean).join(' · ');
}
