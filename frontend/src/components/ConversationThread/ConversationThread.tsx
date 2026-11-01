import './ConversationThread.css'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import SendIcon from '@mui/icons-material/SendOutlined'
import clsx from 'clsx'
import { Link as RouterLink } from 'react-router'
import { ApiError } from '../../api/client'
import { formatDateTime } from '../../api/format'
import type { ConversationDetail } from '../../api/types'
import { StatusDot } from '../StatusDot'
import { DemoWarning } from '../DemoWarning'

type Props = {
  detail: ConversationDetail
  viewerIsClinic: boolean
  subtitle: ReactNode
  back?: { to: string; label: string } | undefined
  actions?: ReactNode | undefined
  onSend: (body: string) => Promise<void>
  onDraft?: (() => Promise<string>) | undefined
}

export function ConversationThread({
  detail,
  viewerIsClinic,
  subtitle,
  back,
  actions,
  onSend,
  onDraft,
}: Props) {
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [drafting, setDrafting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const end = useRef<HTMLDivElement | null>(null)
  const count = detail.messages.length

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' })
  }, [count, detail.conversation.id])

  useEffect(() => {
    setBody('')
    setError(null)
  }, [detail.conversation.id])

  async function send() {
    const text = body.trim()
    if (!text || sending) return
    setSending(true)
    setError(null)
    try {
      await onSend(text)
      setBody('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The message was not sent. Try again.')
    } finally {
      setSending(false)
    }
  }

  async function draft() {
    if (!onDraft) return
    setDrafting(true)
    setError(null)
    try {
      setBody(await onDraft())
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No draft this time. Write the reply yourself.')
    } finally {
      setDrafting(false)
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void send()
    }
  }

  const { conversation } = detail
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
      </Stack>
      <Stack className="messages" aria-live="polite">
        {detail.messages.map((message) => {
          const own = message.author.fromClinic === viewerIsClinic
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
                <Typography variant="body2" className="text">
                  {message.body}
                </Typography>
              </Box>
            </Stack>
          )
        })}
        <Box ref={end} className="end" />
      </Stack>
      <Stack className="composer">
        <DemoWarning what="messages stay in your sandbox clinic" />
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
  )
}
