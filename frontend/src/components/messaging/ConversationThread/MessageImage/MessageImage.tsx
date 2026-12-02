import './MessageImage.css';
import { useState } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { getMessageAttachmentOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../api/queryClient';
import { useObjectUrl } from '../../../../hooks/useObjectUrl';

export type Props = { conversationId: string; attachment: { id: string; width: number; height: number } };

export function MessageImage({ conversationId, attachment }: Props) {
  const image = useQuery({
    ...getMessageAttachmentOptions({ path: { id: conversationId, attachmentId: attachment.id } }),
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
  });
  const url = useObjectUrl(image.data);
  const [open, setOpen] = useState(false);
  if (image.isError)
    return (
      <Typography variant="body2" className="message-image missing">
        The photo could not be loaded
      </Typography>
    );
  if (!url) return <Skeleton variant="rounded" className="message-image loading" />;
  return (
    <>
      <ButtonBase className="message-image" aria-label="Open the photo" onClick={() => setOpen(true)}>
        <img
          src={url}
          alt="Photo sent in the conversation"
          className="photo"
          width={attachment.width}
          height={attachment.height}
          data-testid="message-image"
        />
      </ButtonBase>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="lg"
        slotProps={{ paper: { className: 'message-image-viewer' } }}
        data-testid="message-image-viewer"
      >
        <IconButton className="close" aria-label="Close" onClick={() => setOpen(false)}>
          <CloseIcon />
        </IconButton>
        <img src={url} alt="Photo sent in the conversation" className="full" />
      </Dialog>
    </>
  );
}
