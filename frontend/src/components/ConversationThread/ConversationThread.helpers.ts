import { errorMessage } from '../../api/problems';

export function composerError(
  tooLarge: boolean,
  reply: unknown,
  photo: unknown,
  draft: unknown,
): string | null {
  if (tooLarge) return 'The photo is larger than 5 MB.';
  if (reply) return errorMessage(reply, 'The message was not sent. Try again.');
  if (photo) return errorMessage(photo, 'The photo was not sent. Try again.');
  if (draft) return errorMessage(draft, 'No draft this time. Write the reply yourself.');
  return null;
}
