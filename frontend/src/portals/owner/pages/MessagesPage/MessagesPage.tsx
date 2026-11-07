import './MessagesPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import EditIcon from '@mui/icons-material/EditOutlined';
import { useNavigate, useParams } from 'react-router';
import type { Conversation } from '../../../../api/generated';
import { ConversationList } from '../../../../components/messaging/ConversationList';
import { ConversationThread } from '../../../../components/messaging/ConversationThread';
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
      <QueryView query={detail} loading="Loading conversation" error="This conversation could not be loaded.">
        {(opened) => (
          <ConversationThread
            key={opened.conversation.id}
            detail={opened}
            viewerIsClinic={false}
            subtitle={counterpartOf(opened.conversation)}
            back={phone ? { to: ownerPath.messages(clinicSlug), label: 'Messages' } : undefined}
            canSendPhotos
            canDraft={false}
          />
        )}
      </QueryView>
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
      <QueryView query={conversations} loading="Loading messages" error="Messages could not be loaded.">
        {(loadedConversations) => (
          <MessagingWorkspace
            list={
              <ConversationList
                conversations={loadedConversations}
                selectedId={selectedId}
                hrefFor={hrefFor}
                counterpartOf={counterpartOf}
                emptyMessage="No messages yet"
              />
            }
            thread={thread}
          />
        )}
      </QueryView>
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
