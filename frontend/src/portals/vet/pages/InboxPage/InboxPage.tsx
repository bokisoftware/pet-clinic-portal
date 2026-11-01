import './InboxPage.css'
import { useEffect } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import useMediaQuery from '@mui/material/useMediaQuery'
import { Link as RouterLink, useParams, useSearchParams } from 'react-router'
import {
  draftReplyRequest,
  useConversation,
  useConversations,
  useMarkConversationRead,
  useReply,
  useSendPhoto,
  type InboxFilters,
} from '../../../../api/hooks/useConversations'
import type { Conversation } from '../../../../api/types'
import { ConversationList } from '../../../../components/ConversationList'
import { ConversationThread } from '../../../../components/ConversationThread'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { MessagingWorkspace } from '../../../../components/MessagingWorkspace'
import { PageHeader } from '../../../../components/PageHeader'
import { toShortId, toUuid } from '../../../../lib/ids'
import { ThreadActions } from './ThreadActions'

const PHONE_QUERY = '(max-width: 719px)'
const BASE = '/clinic/inbox'

function counterpartOf(conversation: Conversation): string {
  return conversation.assignedVet
    ? `${conversation.owner.displayName} → ${conversation.assignedVet.displayName}`
    : conversation.owner.displayName
}

export function InboxPage() {
  const { conversationId } = useParams()
  const selectedId = conversationId ? toUuid(conversationId) : undefined
  const [params, setParams] = useSearchParams()
  const phone = useMediaQuery(PHONE_QUERY, { noSsr: true })
  const status = params.get('status') === 'closed' ? 'closed' : 'open'
  const mine = params.get('mine') === '1'
  const unreadOnly = params.get('unread') === '1'
  const filters: InboxFilters = { status, ...(mine ? { mine } : {}), ...(unreadOnly ? { unread: true } : {}) }
  const conversations = useConversations(filters)
  const detail = useConversation(selectedId)
  const reply = useReply(selectedId ?? '')
  const photo = useSendPhoto(selectedId ?? '')
  const markRead = useMarkConversationRead()
  const unread = detail.data?.conversation.unread ?? false
  const { mutate: markAsRead } = markRead
  const search = params.toString()

  useEffect(() => {
    if (selectedId && unread) markAsRead(selectedId)
  }, [selectedId, unread, markAsRead])

  function set(key: string, value: string | null) {
    const next = new URLSearchParams(params)
    if (value === null) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const withSearch = (path: string) => (search ? `${path}?${search}` : path)
  const hrefFor = (conversation: Conversation) => withSearch(`${BASE}/${toShortId(conversation.id)}`)

  const thread =
    selectedId === undefined ? null : detail.isPending ? (
      <LoadingState label="Loading conversation" />
    ) : detail.isError ? (
      <ErrorState message="This conversation could not be loaded." onRetry={() => void detail.refetch()} />
    ) : (
      <ConversationThread
        detail={detail.data}
        viewerIsClinic
        subtitle={
          <>
            {detail.data.conversation.owner.displayName}
            {detail.data.conversation.pet && (
              <>
                {' · '}
                <Link
                  component={RouterLink}
                  to={`/clinic/patients/${toShortId(detail.data.conversation.pet.id)}`}
                  data-testid="conversation-pet-link"
                >
                  {detail.data.conversation.pet.name}
                </Link>
              </>
            )}
          </>
        }
        back={phone ? { to: withSearch(BASE), label: 'Inbox' } : undefined}
        actions={<ThreadActions detail={detail.data} />}
        onSend={async (body) => {
          await reply.mutateAsync(body)
        }}
        onSendPhoto={async (file) => {
          await photo.mutateAsync(file)
        }}
        onDraft={() => draftReplyRequest(detail.data.conversation.id)}
      />
    )

  const toolbar = (
    <>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={status}
        onChange={(_, value: string | null) => value && set('status', value === 'open' ? null : value)}
        aria-label="Conversation status"
      >
        <ToggleButton value="open" data-testid="inbox-open">
          Open
        </ToggleButton>
        <ToggleButton value="closed" data-testid="inbox-closed">
          Closed
        </ToggleButton>
      </ToggleButtonGroup>
      <ToggleButton
        size="small"
        value="mine"
        selected={mine}
        onChange={() => set('mine', mine ? null : '1')}
        data-testid="inbox-mine"
      >
        Assigned to me
      </ToggleButton>
      <ToggleButton
        size="small"
        value="unread"
        selected={unreadOnly}
        onChange={() => set('unread', unreadOnly ? null : '1')}
        data-testid="inbox-unread"
      >
        Unread
      </ToggleButton>
    </>
  )

  return (
    <Box component="section" className="inbox-page" data-testid="inbox-page">
      {!(phone && selectedId) && <PageHeader title="Inbox" />}
      {conversations.isPending && <LoadingState label="Loading the inbox" />}
      {conversations.isError && (
        <ErrorState message="The inbox could not be loaded." onRetry={() => void conversations.refetch()} />
      )}
      {conversations.data && (
        <MessagingWorkspace
          toolbar={toolbar}
          list={
            <ConversationList
              conversations={conversations.data}
              selectedId={selectedId}
              hrefFor={hrefFor}
              counterpartOf={counterpartOf}
              emptyMessage={
                unreadOnly ? 'Nothing unread' : status === 'closed' ? 'No closed conversations' : 'Inbox zero'
              }
            />
          }
          thread={thread}
        />
      )}
    </Box>
  )
}
