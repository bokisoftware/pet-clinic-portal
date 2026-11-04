import './AssistantPage.css';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import HistoryIcon from '@mui/icons-material/History';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router';
import { errorMessage } from '../../../../api/client';
import type { ChatMessage, ChatReply } from './AssistantPage.types';
import { threadAfterAnswer, toChatMessage } from './chatMessages';
import { ConfirmDialog } from '../../../../components/ConfirmDialog';
import { DemoWarning } from '../../../../components/DemoWarning';
import { EmptyState } from '../../../../components/EmptyState';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { PetAvatar } from '../../../../components/PetAvatar';
import { toShortId, toUuid } from '../../../../lib/ids';
import { markScenarioStep } from '../../../../lib/scenarios';
import { usePhone } from '../../../../lib/usePhone';
import { AssistantHistory } from './AssistantHistory';
import { ChatPanel } from './ChatPanel';
import type { AssistantConversation } from '../../../../api/generated/portal';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  listPetsOptions,
  askAssistantMutation,
  deleteAssistantConversationMutation,
  getAssistantConversationOptions,
  getAssistantConversationQueryKey,
  listAssistantConversationsOptions,
  listAssistantConversationsQueryKey,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';
import { type AssistantThread } from '../../../../api/generated/portal';
import { NO_REFRESH } from '../../../../api/queryClient';

type Pending = { key: string; question: string };
type Failure = { key: string; question: string; message: string };

export function AssistantPage() {
  const { clinicSlug = '', conversationId: rawConversationId } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const phone = usePhone();
  const base = `/portal/${clinicSlug}/assistant`;
  const conversationId = rawConversationId ? toUuid(rawConversationId) : undefined;
  const pets = useQuery(listPetsOptions());
  const queryClient = useQueryClient();
  const thread = useQuery({
    ...getAssistantConversationOptions({ path: { id: conversationId ?? '' } }),
    enabled: conversationId !== undefined,
  });
  const petId = thread.data?.conversation.petId ?? toUuid(search.get('petId') ?? '');
  const chosen = pets.data?.find((pet) => pet.id === petId) ?? pets.data?.[0];
  const history = useQuery({
    ...listAssistantConversationsOptions({ query: { petId: chosen?.id ?? '' } }),
    enabled: chosen !== undefined,
  });
  const ask = useMutation({
    ...askAssistantMutation(),
    meta: NO_REFRESH,
    onSuccess: (reply, { path, body }) => {
      queryClient.setQueryData(
        getAssistantConversationQueryKey({ path: { id: reply.conversationId } }),
        (current: AssistantThread | undefined) => threadAfterAnswer(current, path.id, body.question, reply),
      );
      return queryClient.invalidateQueries({ queryKey: listAssistantConversationsQueryKey() });
    },
  });
  const remove = useMutation({
    ...deleteAssistantConversationMutation(),
    onSuccess: (_, { path }) =>
      queryClient.removeQueries({ queryKey: getAssistantConversationQueryKey({ path }) }),
  });
  const [pending, setPending] = useState<Pending | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleting, setDeleting] = useState<AssistantConversation | null>(null);
  const key = conversationId ?? `new:${chosen?.id ?? ''}`;
  const busy = pending !== null;

  const stored: ChatMessage[] = conversationId ? (thread.data?.messages ?? []).map(toChatMessage) : [];
  const unanswered = pending?.key === key ? pending : failure?.key === key ? failure : null;
  const messages: ChatMessage[] = unanswered
    ? [...stored, { id: 'unanswered', role: 'user', text: unanswered.question }]
    : stored;

  function newChatFor(forPetId: string) {
    setHistoryOpen(false);
    void navigate(`${base}?petId=${toShortId(forPetId)}`);
  }

  function open(conversation: AssistantConversation) {
    setHistoryOpen(false);
    void navigate(`${base}/${toShortId(conversation.id)}`);
  }

  async function onAsk(question: string) {
    if (!chosen) return;
    setFailure(null);
    setPending({ key, question });
    try {
      const reply = await ask.mutateAsync({
        path: { id: chosen.id },
        body: conversationId ? { question, conversationId } : { question },
      });
      markScenarioStep('assistant.asked');
      if (!conversationId) void navigate(`${base}/${toShortId(reply.conversationId)}`, { replace: true });
    } catch (error) {
      setFailure({ key, question, message: errorMessage(error, 'The assistant is unavailable. Try again.') });
    } finally {
      setPending(null);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    await remove.mutateAsync({ path: { id: deleting.id } });
    if (deleting.id === conversationId)
      void navigate(`${base}?petId=${toShortId(deleting.petId)}`, { replace: true });
    setDeleting(null);
  }

  function onBook(reply: ChatReply) {
    if (!chosen) return;
    const duration = reply.suggestedAppointment?.durationMinutes ?? 30;
    void navigate(
      `/portal/${clinicSlug}/appointments/new?petId=${toShortId(chosen.id)}&duration=${duration}`,
    );
  }

  const historyList = chosen && (
    <AssistantHistory
      conversations={history.data}
      failed={history.isError}
      activeId={conversationId}
      disabled={busy}
      onRetry={() => void history.refetch()}
      onNew={() => newChatFor(chosen.id)}
      onOpen={open}
      onDelete={setDeleting}
    />
  );

  return (
    <Box component="section" className="assistant-page" data-testid="assistant-page">
      <PageHeader
        title="Assistant"
        actions={
          phone &&
          chosen && (
            <Button
              startIcon={<HistoryIcon />}
              onClick={() => setHistoryOpen(true)}
              data-testid="assistant-history-button"
            >
              Chats
            </Button>
          )
        }
      >
        {pets.isSuccess && pets.data.length > 1 && chosen && (
          <ToggleButtonGroup
            className="assistant-pet-picker"
            exclusive
            size="small"
            value={chosen.id}
            disabled={busy}
            onChange={(_, value: string | null) => value && value !== chosen.id && newChatFor(value)}
            aria-label="Pet"
            data-testid="assistant-pet-select"
          >
            {pets.data.map((pet) => (
              <ToggleButton
                key={pet.id}
                value={pet.id}
                className="pet-option"
                data-testid="assistant-pet-option"
              >
                <PetAvatar pet={pet} size="sm" />
                {pet.name}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        )}
      </PageHeader>
      <DemoWarning what="answers come from AI" />
      {pets.isPending && <LoadingState label="Loading pets" />}
      {pets.isError && (
        <ErrorState message="Your pets could not be loaded." onRetry={() => void pets.refetch()} />
      )}
      {pets.isSuccess && !chosen && (
        <Paper variant="outlined">
          <EmptyState
            message="Add a pet to ask about it"
            action={
              <Button
                variant="outlined"
                component={RouterLink}
                to={`/portal/${clinicSlug}/pets`}
                data-testid="assistant-no-pets"
              >
                Add pet
              </Button>
            }
          />
        </Paper>
      )}
      {chosen && (
        <Stack direction="row" className="assistant-body">
          {!phone && (
            <Box component="aside" className="history-pane">
              {historyList}
            </Box>
          )}
          {conversationId && thread.isError ? (
            <Paper variant="outlined" className="thread-error">
              <ErrorState message="This chat could not be loaded." onRetry={() => void thread.refetch()} />
            </Paper>
          ) : (
            <ChatPanel
              key={key}
              petName={chosen.name}
              recordsHref={`/portal/${clinicSlug}/pets/${toShortId(chosen.id)}?tab=records`}
              messages={messages}
              busy={pending?.key === key}
              loading={conversationId !== undefined && thread.isPending}
              error={failure?.key === key ? failure.message : null}
              onAsk={(question) => void onAsk(question)}
              onBook={onBook}
            />
          )}
        </Stack>
      )}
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
        open={deleting !== null}
        title="Delete this chat?"
        {...(deleting ? { message: `"${deleting.title}" and its answers will be removed.` } : {})}
        confirmLabel="Delete chat"
        busy={remove.isPending}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </Box>
  );
}
