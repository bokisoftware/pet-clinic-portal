import './MessagesPage.css'
import { useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import useMediaQuery from '@mui/material/useMediaQuery'
import EditIcon from '@mui/icons-material/EditOutlined'
import { useNavigate, useParams } from 'react-router'
import {
  useConversation,
  useConversations,
  useMarkConversationRead,
  useReply,
  useSendPhoto,
} from '../../../../api/hooks/useConversations'
import { useClinic } from '../../../../api/hooks/useClinics'
import { usePets } from '../../../../api/hooks/usePets'
import type { Conversation } from '../../../../api/types'
import { ConversationList } from '../../../../components/ConversationList'
import { ConversationThread } from '../../../../components/ConversationThread'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { MessagingWorkspace } from '../../../../components/MessagingWorkspace'
import { NewConversationSheet } from '../../../../components/NewConversationSheet'
import { PageHeader } from '../../../../components/PageHeader'
import { toShortId, toUuid } from '../../../../lib/ids'

const PHONE_QUERY = '(max-width: 719px)'

export function MessagesPage() {
  const { clinicSlug = '', conversationId } = useParams()
  const selectedId = conversationId ? toUuid(conversationId) : undefined
  const base = `/portal/${clinicSlug}/messages`
  const navigate = useNavigate()
  const clinic = useClinic(clinicSlug)
  const pets = usePets()
  const conversations = useConversations()
  const detail = useConversation(selectedId)
  const reply = useReply(selectedId ?? '')
  const photo = useSendPhoto(selectedId ?? '')
  const markRead = useMarkConversationRead()
  const [writing, setWriting] = useState(false)
  const phone = useMediaQuery(PHONE_QUERY, { noSsr: true })
  const clinicName = clinic.data?.name ?? 'Your clinic'
  const unread = detail.data?.conversation.unread ?? false
  const { mutate: markAsRead } = markRead

  useEffect(() => {
    if (selectedId && unread) markAsRead(selectedId)
  }, [selectedId, unread, markAsRead])

  const hrefFor = (conversation: Conversation) => `${base}/${toShortId(conversation.id)}`
  const counterpartOf = (conversation: Conversation) =>
    conversation.assignedVet ? `${conversation.assignedVet.displayName} · ${clinicName}` : clinicName

  const thread =
    selectedId === undefined ? null : detail.isPending ? (
      <LoadingState label="Loading conversation" />
    ) : detail.isError ? (
      <ErrorState message="This conversation could not be loaded." onRetry={() => void detail.refetch()} />
    ) : (
      <ConversationThread
        detail={detail.data}
        viewerIsClinic={false}
        subtitle={counterpartOf(detail.data.conversation)}
        back={phone ? { to: base, label: 'Messages' } : undefined}
        onSend={async (body) => {
          await reply.mutateAsync(body)
        }}
        onSendPhoto={async (file) => {
          await photo.mutateAsync(file)
        }}
      />
    )

  return (
    <Box component="section" className="messages-page" data-testid="messages-page">
      {!(phone && selectedId) && (
        <PageHeader
          title="Messages"
          actions={
            <Button
              variant="contained"
              startIcon={<EditIcon />}
              onClick={() => setWriting(true)}
              data-testid="new-message-button"
            >
              New message
            </Button>
          }
        />
      )}
      {conversations.isPending && <LoadingState label="Loading messages" />}
      {conversations.isError && (
        <ErrorState message="Messages could not be loaded." onRetry={() => void conversations.refetch()} />
      )}
      {conversations.data && (
        <MessagingWorkspace
          list={
            <ConversationList
              conversations={conversations.data}
              selectedId={selectedId}
              hrefFor={hrefFor}
              counterpartOf={counterpartOf}
              emptyMessage="No messages yet"
            />
          }
          thread={thread}
        />
      )}
      <NewConversationSheet
        open={writing}
        title={`Message ${clinicName}`}
        pets={(pets.data ?? []).filter((pet) => pet.archivedAt === null)}
        onClose={() => setWriting(false)}
        onStarted={(started) => {
          setWriting(false)
          void navigate(`${base}/${toShortId(started.conversation.id)}`)
        }}
      />
    </Box>
  )
}
