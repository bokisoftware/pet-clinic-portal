import { usePhone } from '../../../../hooks/usePhone';
import SparkIcon from '@mui/icons-material/AutoAwesomeOutlined';
import { useAiFeature } from '../../../../hooks/useAiFeature';
import './ThreadComposer.css';
import { useState, type KeyboardEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import SendIcon from '@mui/icons-material/SendOutlined';
import PhotoIcon from '@mui/icons-material/AddPhotoAlternateOutlined';
import { useMutation } from '@tanstack/react-query';
import {
  draftConversationReplyMutation,
  sendMessageMutation,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../api/queryClient';
import { PHOTO_MAX_BYTES, PHOTO_TYPES } from '../../../../utils/photos';
import { QuickReplies } from '../QuickReplies';
import { composerError } from '../ConversationThread';
import { UploadSheet } from '../../../files/UploadSheet';
import type { Conversation } from '../../../../api/generated';

export type Props = {
  conversation: Conversation;
  suggestReplies: boolean;
  canSendPhotos: boolean;
  canDraft: boolean;
};

export function ThreadComposer({ conversation, suggestReplies, canSendPhotos, canDraft }: Props) {
  const id = conversation.id;
  const reply = useMutation(sendMessageMutation());
  const draft = useMutation({ ...draftConversationReplyMutation(), meta: NO_REFRESH });
  const draftsOn = useAiFeature('reply_drafts');
  const suggestionsOn = useAiFeature(canDraft ? 'reply_drafts' : 'quick_replies');
  const [attaching, setAttaching] = useState(false);
  const [body, setBody] = useState('');
  const sending = reply.isPending;
  const error = composerError(reply.error, null, draft.error);

  function dismiss() {
    reply.reset();
    draft.reset();
  }

  function send() {
    const text = body.trim();
    if (!text || sending) return;
    dismiss();
    reply.mutate({ path: { id }, body: { body: text } }, { onSuccess: () => setBody('') });
  }

  function requestDraft() {
    dismiss();
    draft.mutate({ path: { id } }, { onSuccess: (result) => setBody(result.draft) });
  }

  const phone = usePhone();

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    if (!phone || event.ctrlKey || event.metaKey) {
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
        {canSendPhotos && (
          <>
            <Button
              startIcon={<PhotoIcon />}
              onClick={() => setAttaching(true)}
              disabled={sending}
              data-testid="send-photo-button"
            >
              Photo
            </Button>
            <UploadSheet
              open={attaching}
              title="Send a photo"
              endpoint={`/api/v1/conversations/${id}/images`}
              accept={PHOTO_TYPES}
              maxBytes={PHOTO_MAX_BYTES}
              onClose={() => setAttaching(false)}
            />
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
