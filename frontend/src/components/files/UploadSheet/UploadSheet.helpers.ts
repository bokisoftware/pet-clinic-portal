import Uppy from '@uppy/core';
import ImageEditor from '@uppy/image-editor';
import XHRUpload from '@uppy/xhr-upload';
import { refreshSession } from '../../../api/refreshSession';
import { getAccessToken } from '../../../auth/store';
import { UPLOAD_FAILED } from './UploadSheet.constants';
import type { UploadOutcome, UploadTarget, UppyHandlers } from './UploadSheet.types';

export function problemMessage(text: string | undefined): string {
  try {
    const body: unknown = JSON.parse(text ?? '');
    if (typeof body !== 'object' || body === null) return UPLOAD_FAILED;
    const errors: unknown[] = 'errors' in body && Array.isArray(body.errors) ? body.errors : [];
    const first = errors[0];
    if (
      typeof first === 'object' &&
      first !== null &&
      'message' in first &&
      typeof first.message === 'string'
    )
      return first.message;
    return 'detail' in body && typeof body.detail === 'string' ? body.detail : UPLOAD_FAILED;
  } catch {
    return UPLOAD_FAILED;
  }
}

function responseTextOf(response: unknown): string | undefined {
  if (typeof response !== 'object' || response === null || !('responseText' in response)) return undefined;
  return typeof response.responseText === 'string' ? response.responseText : undefined;
}

export function createUppy(target: UploadTarget, handlers: UppyHandlers) {
  const uppy = new Uppy<Record<string, string>, Record<string, never>>({
    autoProceed: false,
    restrictions: {
      maxNumberOfFiles: target.maxFiles ?? 1,
      maxFileSize: target.maxBytes,
      allowedFileTypes: target.accept.split(','),
    },
    meta: target.fields ?? {},
    onBeforeUpload: (files) => {
      if (!handlers.demo) return files;
      handlers.onRefused();
      return false;
    },
  });
  uppy.use(XHRUpload, {
    endpoint: target.endpoint,
    method: target.method ?? 'POST',
    formData: true,
    fieldName: 'file',
    allowedMetaFields: Object.keys(target.fields ?? {}),
    headers: () => ({ authorization: `Bearer ${getAccessToken() ?? ''}` }),
    onBeforeRequest: async () => {
      await refreshSession();
    },
    getResponseData: () => ({}),
  });
  if (target.crop) uppy.use(ImageEditor, { quality: 0.9, cropperOptions: { aspectRatio: 1, viewMode: 1 } });
  uppy.on('upload-error', (_file, _error, response) => {
    handlers.onError(problemMessage(responseTextOf(response)));
  });
  return uppy;
}

export function uploaded(result: UploadOutcome): boolean {
  return (result.successful?.length ?? 0) > 0 && (result.failed?.length ?? 0) === 0;
}
