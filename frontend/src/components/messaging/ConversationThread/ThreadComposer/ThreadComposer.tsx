import SparkIcon from '@mui/icons-material/AutoAwesomeOutlined';
import { useUploadsAllowed } from '../../../../lib/useUploadsAllowed';
import { useAiFeature } from '../../../../lib/useAiFeature';
import './ThreadComposer.css';
import { useRef, useState, type KeyboardEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import SendIcon from '@mui/icons-material/SendOutlined';
import PhotoIcon from '@mui/icons-material/AddPhotoAlternateOutlined';
import { useMutation } from '@tanstack/react-query';
import {
  draftConversationReplyMutation,
  sendImageMutation,
  sendMessageMutation,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../api/queryClient';
import { PHOTO_TYPES } from '../../../../lib/photos';
import { QuickReplies } from '../QuickReplies';
import { composerError } from '../ConversationThread.helpers';
import type { Props } from './ThreadComposer.types';

export function ThreadComposer({ conversation, suggestReplies, canSendPhotos, canDraft }: Props) {
  const uploadsAllowed = useUploadsAllowed(canSendPhotos);
  const id = conversation.id;
  const reply = useMutation(sendMessageMutation());
  const photo = useMutation(sendImageMutation());
  const draft = useMutation({ ...draftConversationReplyMutation(), meta: NO_REFRESH });
  const draftsOn = useAiFeature('reply_drafts');
  const suggestionsOn = useAiFeature(canDraft ? 'reply_drafts' : 'quick_replies');
  const photoInput = useRef<HTMLInputElement | null>(null);
  const [body, setBody] = useState('');
  const sending = reply.isPending || photo.isPending;
  const error = composerError(reply.error, photo.error, draft.error);

  function dismiss() {
    reply.reset();
    photo.reset();
    draft.reset();
  }

  function send() {
    const text = body.trim();
    if (!text || sending) return;
    dismiss();
    reply.mutate({ path: { id }, body: { body: text } }, { onSuccess: () => setBody('') });
  }

  function sendPhoto(file: File | undefined) {
    if (photoInput.current) photoInput.current.value = '';
    if (!file) return;
    dismiss();
    photo.mutate({ path: { id }, body: { file } });
  }

  function requestDraft() {
    dismiss();
    draft.mutate({ path: { id } }, { onSuccess: (result) => setBody(result.draft) });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      send();
    }
  }

  return (
    <Stack className="thread-composer">
      {suggestReplies && suggestionsOn && (
        <QuickReplies
          conversationId={id}
          feature={canDraft ? 'reply_drafts' : 'quick_replies'}
          onPick={setBody}
        />
      )}
      {error && (
        <Alert severity="error" onClose={dismiss} data-testid="composer-error">
          {error}
        </Alert>
      )}
      <TextField
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={onKeyDown}
        multiline
        minRows={2}
        maxRows={8}
        fullWidth
        placeholder={conversation.status === 'closed' ? 'Reply to open it again' : 'Write a reply'}
        hiddenLabel
        slotProps={{ htmlInput: { 'aria-label': 'Reply', 'data-testid': 'reply-input', maxLength: 5000 } }}
      />
      <Stack direction="row" className="composer-actions">
        {uploadsAllowed && (
          <>
            <input
              ref={photoInput}
              type="file"
              accept={PHOTO_TYPES}
              className="photo-input"
              onChange={(event) => sendPhoto(event.target.files?.[0])}
              data-testid="photo-input"
              aria-label="Photo"
            />
            <Button
              startIcon={<PhotoIcon />}
              onClick={() => photoInput.current?.click()}
              disabled={sending}
              data-testid="send-photo-button"
            >
              Photo
            </Button>
          </>
        )}
        {canDraft && draftsOn && (
          <Button
            startIcon={<SparkIcon />}
            onClick={requestDraft}
            disabled={draft.isPending}
            data-testid="draft-reply-button"
          >
            {draft.isPending ? 'Drafting' : 'Draft'}
          </Button>
        )}
        <Button
          variant="contained"
          endIcon={<SendIcon />}
          onClick={send}
          disabled={!body.trim() || sending}
          data-testid="send-reply-button"
        >
          Send
        </Button>
      </Stack>
    </Stack>
  );
}
