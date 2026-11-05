import { errorMessage, fieldErrorsOf } from '../../../api/problems';

export function composerError(reply: unknown, photo: unknown, draft: unknown): string | null {
  if (reply) return errorMessage(reply, 'The message was not sent. Try again.');
  if (photo)
    return fieldErrorsOf(photo)[0]?.message ?? errorMessage(photo, 'The photo was not sent. Try again.');
  if (draft) return errorMessage(draft, 'No draft this time. Write the reply yourself.');
  return null;
}
