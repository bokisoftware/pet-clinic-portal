import './MessagesPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import EditIcon from '@mui/icons-material/EditOutlined';
import { useNavigate, useParams } from 'react-router';
import type { Conversation } from '../../../../api/generated';
import { ConversationList } from '../../../../components/messaging/ConversationList';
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
import { OpenConversation } from '../../../../components/messaging/OpenConversation';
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
  const writing = useSheet();
  const phone = usePhone();
  const clinicName = clinic.data?.name ?? 'Your clinic';
  const hrefFor = (conversation: Conversation) => ownerPath.conversation(clinicSlug, conversation.id);
  const counterpartOf = (conversation: Conversation) =>
    conversation.assignedVet ? `${conversation.assignedVet.displayName} · ${clinicName}` : clinicName;

  const thread =
    selectedId === undefined ? null : (
      <OpenConversation
        conversationId={selectedId}
        viewerIsClinic={false}
        subtitleOf={(opened) => counterpartOf(opened.conversation)}
        back={phone ? { to: ownerPath.messages(clinicSlug), label: 'Messages' } : undefined}
        canSendPhotos
        canDraft={false}
      />
    );

  return (
    <Box component="section" className="messages-page messaging-page" data-testid="messages-page">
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
