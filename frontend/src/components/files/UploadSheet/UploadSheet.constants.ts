import type { UploadKind } from './UploadSheet.types';

export const DEMO_REFUSAL: Record<UploadKind, string> = {
  image: 'For security reasons we don’t allow image uploads in demo mode.',
  file: 'For security reasons we don’t allow file uploads in demo mode.',
};

export const UPLOAD_FAILED = 'The upload failed. Try again.';
