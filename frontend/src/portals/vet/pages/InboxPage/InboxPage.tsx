import './InboxPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router';
import { type Conversation, type ListConversationsData } from '../../../../api/generated';
import { ConversationList } from '../../../../components/messaging/ConversationList';
import { ConversationThread } from '../../../../components/messaging/ConversationThread';
import { MessagingWorkspace } from '../../../../components/messaging/MessagingWorkspace';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { toUuid } from '../../../../lib/ids';
import { ThreadActions } from './ThreadActions';
import { usePhone } from '../../../../lib/usePhone';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listConversationsOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { useOpenConversation } from '../../../../lib/useOpenConversation';
import { urgentFirst, counterpartOf, inboxEmptyMessage } from './InboxPage.helpers';
import { vetPath } from '../../../../app/paths';

export function InboxPage() {
  const { conversationId } = useParams();
  const selectedId = conversationId ? toUuid(conversationId) : undefined;
  const [params, setParams] = useSearchParams();
  const phone = usePhone();
  const status = params.get('status') === 'closed' ? 'closed' : 'open';
  const mine = params.get('mine') === '1';
  const unreadOnly = params.get('unread') === '1';
  const urgent = params.get('urgent') === '1';
  const filters: ListConversationsData['query'] = {
    status,
    ...(mine ? { mine } : {}),
    ...(unreadOnly ? { unread: true } : {}),
  };
  const conversations = useQuery({
    ...listConversationsOptions({ query: filters }),
    placeholderData: keepPreviousData,
  });
  const detail = useOpenConversation(selectedId);
  const search = params.toString();

  function set(key: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  }

  const withSearch = (path: string) => (search ? `${path}?${search}` : path);
  const hrefFor = (conversation: Conversation) => withSearch(vetPath.conversation(conversation.id));

  const thread =
    selectedId === undefined ? null : (
      <QueryView query={detail} loading="Loading conversation" error="This conversation could not be loaded.">
        {(opened) => (
          <ConversationThread
            key={opened.conversation.id}
            detail={opened}
            viewerIsClinic
            subtitle={
              <>
                {opened.conversation.owner.displayName}
                {opened.conversation.pet && (
                  <>
                    {' · '}
                    <Link
                      component={RouterLink}
                      to={vetPath.patient(opened.conversation.pet.id)}
                      data-testid="conversation-pet-link"
                    >
                      {opened.conversation.pet.name}
                    </Link>
                  </>
                )}
              </>
            }
            back={phone ? { to: withSearch(vetPath.inbox()), label: 'Inbox' } : undefined}
            actions={<ThreadActions detail={opened} />}
            canSendPhotos
            canDraft
          />
        )}
      </QueryView>
    );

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
      <ToggleButton
        size="small"
        value="urgent"
        selected={urgent}
        onChange={() => set('urgent', urgent ? null : '1')}
        data-testid="inbox-urgent-first"
      >
        Urgent first
      </ToggleButton>
    </>
  );

  return (
    <Box component="section" className="inbox-page" data-testid="inbox-page">
      {!(phone && selectedId) && <PageHeader title="Inbox" />}
      <QueryView query={conversations} loading="Loading the inbox" error="The inbox could not be loaded.">
        {(loadedConversations) => (
          <MessagingWorkspace
            toolbar={toolbar}
            list={
              <ConversationList
                conversations={urgent ? urgentFirst(loadedConversations) : loadedConversations}
                selectedId={selectedId}
                hrefFor={hrefFor}
                counterpartOf={counterpartOf}
                emptyMessage={inboxEmptyMessage(unreadOnly, status)}
              />
            }
            thread={thread}
          />
        )}
      </QueryView>
    </Box>
  );
}
