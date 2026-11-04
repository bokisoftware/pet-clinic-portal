import './ConversationThread.css';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import SendIcon from '@mui/icons-material/SendOutlined';
import PhotoIcon from '@mui/icons-material/AddPhotoAlternateOutlined';
import clsx from 'clsx';
import { Link as RouterLink } from 'react-router';
import { errorMessage } from '../../api/client';
import { formatDateTime } from '../../lib/format';
import type { ConversationDetail, ConversationTriage } from '../../api/generated/portal';
import { StatusDot } from '../StatusDot';
import { DemoWarning } from '../DemoWarning';
import { MessageImage } from '../MessageImage';
import { QuickReplies } from '../QuickReplies';
import { MAX_PHOTO_BYTES, PHOTO_TYPES } from '../../lib/photos';
import { urgencyTone } from '../../lib/status';

const TRIAGE_ACTION: Record<ConversationTriage['suggestedAction'], string> = {
  reply: 'A reply should do',
  book: 'Suggest a visit',
  call: 'Call the owner',
};

type Props = {
  detail: ConversationDetail;
  viewerIsClinic: boolean;
  subtitle: ReactNode;
  back?: { to: string; label: string } | undefined;
  actions?: ReactNode | undefined;
  onSend: (body: string) => Promise<void>;
  onSendPhoto?: ((file: File) => Promise<void>) | undefined;
  onDraft?: (() => Promise<string>) | undefined;
};

export function ConversationThread({
  detail,
  viewerIsClinic,
  subtitle,
  back,
  actions,
  onSend,
  onSendPhoto,
  onDraft,
}: Props) {
  const photoInput = useRef<HTMLInputElement | null>(null);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement | null>(null);
  const count = detail.messages.length;

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' });
  }, [count, detail.conversation.id]);

  useEffect(() => {
    setBody('');
    setError(null);
  }, [detail.conversation.id]);

  async function send() {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      await onSend(text);
      setBody('');
    } catch (err) {
      setError(errorMessage(err, 'The message was not sent. Try again.'));
    } finally {
      setSending(false);
    }
  }

  async function sendPhoto(file: File | undefined) {
    if (photoInput.current) photoInput.current.value = '';
    if (!file || !onSendPhoto) return;
    if (file.size > MAX_PHOTO_BYTES) {
      setError('The photo is larger than 5 MB.');
      return;
    }
    setSending(true);
    setError(null);
    try {
      await onSendPhoto(file);
    } catch (err) {
      setError(errorMessage(err, 'The photo was not sent. Try again.'));
    } finally {
      setSending(false);
    }
  }

  async function draft() {
    if (!onDraft) return;
    setDrafting(true);
    setError(null);
    try {
      setBody(await onDraft());
    } catch (err) {
      setError(errorMessage(err, 'No draft this time. Write the reply yourself.'));
    } finally {
      setDrafting(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void send();
    }
  }

  const { conversation } = detail;
  const triage = viewerIsClinic ? (conversation.triage ?? null) : null;
  const last = detail.messages.at(-1);
  const lastFromOther = last !== undefined && last.author.fromClinic !== viewerIsClinic;
  const lastOwn = [...detail.messages].reverse().find((m) => m.author.fromClinic === viewerIsClinic);
  const seen =
    lastOwn !== undefined &&
    detail.otherReadAt !== null &&
    Date.parse(detail.otherReadAt) >= Date.parse(lastOwn.createdAt);
  return (
    <Paper variant="outlined" className="conversation-thread" data-testid="conversation-thread">
      <Stack className="head">
        {back && (
          <Link component={RouterLink} to={back.to} className="back" data-testid="back-to-conversations">
            <ArrowBackIcon fontSize="inherit" />
            {back.label}
          </Link>
        )}
        <Stack direction="row" className="title-row">
          <Stack className="titles">
            <Typography variant="h6" component="h2" className="subject" data-testid="conversation-subject">
              {conversation.subject}
            </Typography>
            <Typography variant="body2" className="subtitle">
              {subtitle}
            </Typography>
          </Stack>
          <Stack direction="row" className="actions">
            {conversation.status === 'closed' && (
              <StatusDot label="Closed" tone="neutral" testId="conversation-closed" />
            )}
            {actions}
          </Stack>
        </Stack>
        {triage && (
          <Stack direction="row" className="triage" data-testid="conversation-triage">
            <AutoAwesomeIcon className="ai-mark" fontSize="inherit" />
            <StatusDot label={triage.urgency} tone={urgencyTone(triage.urgency)} testId="triage-urgency" />
            <Typography variant="body2" className="reason">
              {triage.reason}
              {' · '}
              <Typography component="span" variant="body2" className="action" data-testid="triage-action">
                {TRIAGE_ACTION[triage.suggestedAction]}
              </Typography>
            </Typography>
          </Stack>
        )}
      </Stack>
      <Stack className="messages" aria-live="polite">
        {detail.messages.map((message) => {
          const own = message.author.fromClinic === viewerIsClinic;
          return (
            <Stack
              key={message.id}
              className={clsx('message', own ? 'own' : 'theirs')}
              data-testid="chat-message"
              data-own={own}
            >
              <Typography variant="caption" className="meta">
                {message.author.displayName} · {formatDateTime(message.createdAt)}
              </Typography>
              <Box className="bubble">
                {message.attachment && (
                  <MessageImage conversationId={conversation.id} attachment={message.attachment} />
                )}
                {message.body && (
                  <Typography variant="body2" className="text">
                    {message.body}
                  </Typography>
                )}
              </Box>
              {seen && message.id === lastOwn.id && (
                <Typography variant="caption" className="receipt" data-testid="read-receipt">
                  Seen
                </Typography>
              )}
            </Stack>
          );
        })}
        <Box ref={end} className="end" />
      </Stack>
      <Stack className="composer">
        <DemoWarning what="messages stay in this clinic" />
        {lastFromOther && (
          <QuickReplies conversationId={conversation.id} lastMessageId={last.id} onPick={setBody} />
        )}
        {error && (
          <Alert severity="error" onClose={() => setError(null)} data-testid="composer-error">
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
          {onSendPhoto && (
            <>
              <input
                ref={photoInput}
                type="file"
                accept={PHOTO_TYPES}
                className="photo-input"
                onChange={(event) => void sendPhoto(event.target.files?.[0])}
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
          {onDraft && (
            <Button
              startIcon={<AutoAwesomeIcon />}
              onClick={() => void draft()}
              disabled={drafting}
              data-testid="draft-reply-button"
            >
              {drafting ? 'Drafting' : 'Draft reply with AI'}
            </Button>
          )}
          <Button
            variant="contained"
            endIcon={<SendIcon />}
            onClick={() => void send()}
            disabled={!body.trim() || sending}
            data-testid="send-reply-button"
          >
            Send
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
