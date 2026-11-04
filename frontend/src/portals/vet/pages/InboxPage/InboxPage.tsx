import './InboxPage.css';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router';
import type { Conversation } from '../../../../api/generated/portal';
import { ConversationList } from '../../../../components/ConversationList';
import { ConversationThread } from '../../../../components/ConversationThread';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { MessagingWorkspace } from '../../../../components/MessagingWorkspace';
import { PageHeader } from '../../../../components/PageHeader';
import { toShortId, toUuid } from '../../../../lib/ids';
import { ThreadActions } from './ThreadActions';
import { usePhone } from '../../../../lib/usePhone';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listConversationsOptions } from '../../../../api/generated/portal/@tanstack/react-query.gen';
import { draftConversationReply, type ListConversationsData } from '../../../../api/generated/portal';
import { useOpenConversation } from '../../../../lib/useOpenConversation';

const BASE = '/clinic/inbox';
const URGENCY_RANK = { urgent: 0, soon: 1, routine: 2 };

function urgentFirst(conversations: Conversation[]): Conversation[] {
  const rank = (conversation: Conversation) =>
    conversation.triage ? URGENCY_RANK[conversation.triage.urgency] : URGENCY_RANK.routine;
  return [...conversations].sort((a, b) => rank(a) - rank(b));
}

function counterpartOf(conversation: Conversation): string {
  return conversation.assignedVet
    ? `${conversation.owner.displayName} → ${conversation.assignedVet.displayName}`
    : conversation.owner.displayName;
}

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
  const { detail, send, sendPhoto } = useOpenConversation(selectedId);
  const search = params.toString();

  function set(key: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  }

  const withSearch = (path: string) => (search ? `${path}?${search}` : path);
  const hrefFor = (conversation: Conversation) => withSearch(`${BASE}/${toShortId(conversation.id)}`);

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
        onSend={send}
        onSendPhoto={sendPhoto}
        onDraft={async () =>
          (await draftConversationReply({ path: { id: detail.data.conversation.id } })).data.draft
        }
      />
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
      {conversations.isPending && <LoadingState label="Loading the inbox" />}
      {conversations.isError && (
        <ErrorState message="The inbox could not be loaded." onRetry={() => void conversations.refetch()} />
      )}
      {conversations.data && (
        <MessagingWorkspace
          toolbar={toolbar}
          list={
            <ConversationList
              conversations={urgent ? urgentFirst(conversations.data) : conversations.data}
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
  );
}
