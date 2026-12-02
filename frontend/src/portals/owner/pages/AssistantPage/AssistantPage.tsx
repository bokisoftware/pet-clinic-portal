import { useAiFeature } from '../../../../hooks/useAiFeature';
import './AssistantPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import HistoryIcon from '@mui/icons-material/History';
import { useNavigate, useParams } from 'react-router';
import { useAsk, useAssistantScope, useChatRemoval } from './AssistantPage.hooks';
import { bookingFor } from './AssistantPage.helpers';
import { AssistantPetPicker } from './AssistantPetPicker';
import { ConfirmDialog } from '../../../../components/ui/ConfirmDialog';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { usePhone } from '../../../../hooks/usePhone';
import { AssistantHistory } from './AssistantHistory';
import { ChatPanel } from './ChatPanel';
import { type AssistantConversation } from '../../../../api/generated';
import { ownerPath } from '../../../../app/paths';
import type { AssistantAnswer, AssistantThread, Pet } from '../../../../api/generated';

export type ChatReply = Pick<AssistantAnswer, 'answer' | 'citations' | 'suggestedAppointment'>;

export type ChatMessage =
  { id: string; role: 'user'; text: string } | { id: string; role: 'assistant'; reply: ChatReply };

export type Asked = { petId: string | null; body: { question: string; conversationId?: string } };

export type ChatScope = {
  clinicSlug: string;
  conversationId: string | undefined;
  chosen: Pet | null;
  thread: AssistantThread | undefined;
};

export function AssistantPage() {
  const assistantOn = useAiFeature('assistant');
  const { clinicSlug = '', conversationId: rawConversationId } = useParams();
  const navigate = useNavigate();
  const phone = usePhone();
  const { conversationId, pets, thread, chosen, history, threadFailed, threadLoading } =
    useAssistantScope(rawConversationId);
  const chat = useAsk({ clinicSlug, conversationId, chosen, thread: thread.data });
  const removal = useChatRemoval(clinicSlug, conversationId);
  const [historyOpen, setHistoryOpen] = useState(false);

  function newChatFor(forPetId: string | null) {
    setHistoryOpen(false);
    void navigate(ownerPath.assistant(clinicSlug, forPetId ?? undefined));
  }

  function open(conversation: AssistantConversation) {
    setHistoryOpen(false);
    void navigate(ownerPath.chat(clinicSlug, conversation.id));
  }

  function onBook(reply: ChatReply) {
    void navigate(ownerPath.book(clinicSlug, bookingFor(chosen?.id, reply)));
  }

  const historyList = (
    <AssistantHistory
      conversations={history.data}
      petNames={Object.fromEntries((pets.data ?? []).map((pet) => [pet.id, pet.name]))}
      failed={history.isError}
      activeId={conversationId}
      disabled={chat.asking}
      onRetry={() => void history.refetch()}
      onNew={() => newChatFor(chosen?.id ?? null)}
      onOpen={open}
      onDelete={removal.setDeleting}
    />
  );

  if (!assistantOn)
    return (
      <Box component="section" className="assistant-page" data-testid="assistant-page">
        <PageHeader title="Assistant" />
        <EmptyState message="The assistant is turned off. You can turn it on again in Account, under AI features." />
      </Box>
    );

  return (
    <Box component="section" className="assistant-page" data-testid="assistant-page">
      <PageHeader
        title="Assistant"
        actions={
          <>
            {phone && (
              <Button
                startIcon={<HistoryIcon />}
                onClick={() => setHistoryOpen(true)}
                data-testid="assistant-history-button"
              >
                Chats
              </Button>
            )}
          </>
        }
      />
      <QueryView query={pets} loading="Loading pets" error="Your pets could not be loaded.">
        {(loadedPets) => (
          <Stack direction="row" className="assistant-body">
            {!phone && (
              <Box component="aside" className="history-pane">
                {historyList}
              </Box>
            )}
            {threadFailed ? (
              <Paper variant="outlined" className="thread-error">
                <ErrorState message="This chat could not be loaded." onRetry={() => void thread.refetch()} />
              </Paper>
            ) : (
              <ChatPanel
                key={chat.key}
                petName={chosen?.name}
                picker={
                  loadedPets.length > 0 ? (
                    <AssistantPetPicker
                      pets={loadedPets}
                      chosenId={chosen?.id ?? null}
                      disabled={chat.asking}
                      onPick={newChatFor}
                    />
                  ) : undefined
                }
                recordsHref={chosen ? ownerPath.pet(clinicSlug, chosen.id, 'records') : undefined}
                messages={chat.messages}
                busy={chat.busy}
                loading={threadLoading}
                error={chat.error}
                onAsk={chat.onAsk}
                onBook={onBook}
              />
            )}
          </Stack>
        )}
      </QueryView>
      {phone && (
        <Drawer
          anchor="left"
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          classes={{ paper: 'assistant-history-drawer' }}
        >
          {historyList}
        </Drawer>
      )}
      <ConfirmDialog
        open={removal.deleting !== null}
        title="Delete this chat?"
        {...(removal.deleting
          ? { message: `"${removal.deleting.title}" and its answers will be removed.` }
          : {})}
        confirmLabel="Delete chat"
        busy={removal.pending}
        error={removal.error}
        onConfirm={removal.confirm}
        onClose={removal.close}
      />
    </Box>
  );
}
