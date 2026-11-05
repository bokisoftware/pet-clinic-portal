import './MessagesPage.css';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import EditIcon from '@mui/icons-material/EditOutlined';
import { useNavigate, useParams } from 'react-router';
import type { Conversation } from '../../../../api/generated';
import { ConversationList } from '../../../../components/messaging/ConversationList';
import { ConversationThread } from '../../../../components/messaging/ConversationThread';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { MessagingWorkspace } from '../../../../components/messaging/MessagingWorkspace';
import { NewConversationSheet } from '../../../../components/messaging/NewConversationSheet';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { toUuid } from '../../../../lib/ids';
import { usePhone } from '../../../../lib/usePhone';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import {
  listPetsOptions,
  getClinicOptions,
  listConversationsOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { useOpenConversation } from '../../../../lib/useOpenConversation';
import { ownerPath } from '../../../../app/paths';
import { useSheet } from '../../../../lib/useSheet';

export function MessagesPage() {
  const { clinicSlug = '', conversationId } = useParams();
  const selectedId = conversationId ? toUuid(conversationId) : undefined;
  const navigate = useNavigate();
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const pets = useQuery(listPetsOptions());
  const conversations = useQuery({ ...listConversationsOptions(), placeholderData: keepPreviousData });
  const detail = useOpenConversation(selectedId);
  const writing = useSheet();
  const phone = usePhone();
  const clinicName = clinic.data?.name ?? 'Your clinic';
  const hrefFor = (conversation: Conversation) => ownerPath.conversation(clinicSlug, conversation.id);
  const counterpartOf = (conversation: Conversation) =>
    conversation.assignedVet ? `${conversation.assignedVet.displayName} · ${clinicName}` : clinicName;

  const thread =
    selectedId === undefined ? null : (
      <>
        {detail.isPending && <LoadingState label="Loading conversation" />}
        {detail.isError && (
          <ErrorState
            message="This conversation could not be loaded."
            onRetry={() => void detail.refetch()}
          />
        )}
        {detail.data && !detail.isError && (
          <ConversationThread
            key={detail.data.conversation.id}
            detail={detail.data}
            viewerIsClinic={false}
            subtitle={counterpartOf(detail.data.conversation)}
            back={phone ? { to: ownerPath.messages(clinicSlug), label: 'Messages' } : undefined}
            canSendPhotos
            canDraft={false}
          />
        )}
      </>
    );

  return (
    <Box component="section" className="messages-page" data-testid="messages-page">
      {!(phone && selectedId) && (
        <PageHeader
          title="Messages"
          actions={
            <Button
              variant="contained"
              startIcon={<EditIcon />}
              onClick={writing.show}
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
        key={writing.key}
        open={writing.open}
        title={`Message ${clinicName}`}
        pets={(pets.data ?? []).filter((pet) => pet.archivedAt === null)}
        onClose={writing.hide}
        onStarted={(started) => {
          writing.hide();
          void navigate(ownerPath.conversation(clinicSlug, started.conversation.id));
        }}
      />
    </Box>
  );
}
