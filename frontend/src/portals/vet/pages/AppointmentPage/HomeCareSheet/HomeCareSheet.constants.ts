import { zNoteData } from '../../../../../api/generated/zod.gen';

export const HOME_CARE_MAX_CHARS = zNoteData.shape.text.maxLength ?? 0;
