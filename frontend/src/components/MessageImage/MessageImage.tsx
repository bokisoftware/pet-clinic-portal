import './MessageImage.css';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { getMessageAttachmentOptions } from '../../api/generated/portal/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../api/queryClient';
import { toObjectUrl } from '../../lib/objectUrl';

type Props = { conversationId: string; attachment: { id: string; width: number; height: number } };

export function MessageImage({ conversationId, attachment }: Props) {
  const url = useQuery({
    ...getMessageAttachmentOptions({ path: { id: conversationId, attachmentId: attachment.id } }),
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
    select: toObjectUrl,
  });
  if (url.isError)
    return (
      <Typography variant="body2" className="message-image missing">
        The photo could not be loaded
      </Typography>
    );
  if (!url.data) return <Skeleton variant="rounded" className="message-image loading" />;
  return (
    <a href={url.data} target="_blank" rel="noreferrer" className="message-image">
      <img
        src={url.data}
        alt="Photo sent in the conversation"
        className="photo"
        width={attachment.width}
        height={attachment.height}
        data-testid="message-image"
      />
    </a>
  );
}
