import './MessageImage.css'
import Skeleton from '@mui/material/Skeleton'
import Typography from '@mui/material/Typography'
import { useAttachmentUrl } from '../../api/hooks/useConversations'

type Props = { conversationId: string; attachment: { id: string; width: number; height: number } }

export function MessageImage({ conversationId, attachment }: Props) {
  const url = useAttachmentUrl(conversationId, attachment.id)
  if (url.isError)
    return (
      <Typography variant="body2" className="message-image-missing">
        The photo could not be loaded
      </Typography>
    )
  if (!url.data) return <Skeleton variant="rounded" className="message-image-loading" />
  return (
    <a href={url.data} target="_blank" rel="noreferrer" className="message-image-link">
      <img
        src={url.data}
        alt="Photo sent in the conversation"
        className="message-image"
        width={attachment.width}
        height={attachment.height}
        data-testid="message-image"
      />
    </a>
  )
}
