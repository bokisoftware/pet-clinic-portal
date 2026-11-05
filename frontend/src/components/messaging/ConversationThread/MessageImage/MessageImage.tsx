import './MessageImage.css';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { getMessageAttachmentOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../api/queryClient';
import { useObjectUrl } from '../../../../lib/useObjectUrl';
import type { Props } from './MessageImage.types';

export function MessageImage({ conversationId, attachment }: Props) {
  const image = useQuery({
    ...getMessageAttachmentOptions({ path: { id: conversationId, attachmentId: attachment.id } }),
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
  });
  const url = useObjectUrl(image.data);
  if (image.isError)
    return (
      <Typography variant="body2" className="message-image missing">
        The photo could not be loaded
      </Typography>
    );
  if (!url) return <Skeleton variant="rounded" className="message-image loading" />;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="message-image">
      <img
        src={url}
        alt="Photo sent in the conversation"
        className="photo"
        width={attachment.width}
        height={attachment.height}
        data-testid="message-image"
      />
    </a>
  );
}
