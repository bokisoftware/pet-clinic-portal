import { toObjectUrl } from '../../lib/objectUrl';
import { getFileContent, type FileResponse, getFilePreview } from '../../api/generated';

export async function contentUrl(fileId: string): Promise<string> {
  return toObjectUrl((await getFileContent({ path: { file_id: fileId } })).data);
}

export async function previewUrl(file: FileResponse): Promise<string> {
  if (!file.hasPreview) return contentUrl(file.id);
  return toObjectUrl((await getFilePreview({ path: { file_id: file.id } })).data);
}
