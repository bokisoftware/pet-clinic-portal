import type { FileResponse } from '../../../../api/generated';
import { KIND_LABEL } from './FileTile.constants';

export function describe(file: FileResponse): string {
  const dicom = file.dicom ? [file.dicom.modality, file.dicom.bodyPart].filter(Boolean).join(' · ') : '';
  return dicom || KIND_LABEL[file.kind];
}
