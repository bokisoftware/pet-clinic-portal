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
import { errorMessage } from '../../../../api/problems';
import type { ChatMessage, ChatReply, Pending, Failure } from './AssistantPage.types';
import { threadAfterAnswer, toChatMessage } from './chatMessages';
import { ConfirmDialog } from '../../../../components/ConfirmDialog';
import { DemoWarning } from '../../../../components/DemoWarning';
import { EmptyState } from '../../../../components/EmptyState';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { PetAvatar } from '../../../../components/PetAvatar';
import { toUuid } from '../../../../lib/ids';
import { markScenarioStep } from '../../../../lib/scenarios';
import { usePhone } from '../../../../lib/usePhone';
import { AssistantHistory } from './AssistantHistory';
import { ChatPanel } from './ChatPanel';
import { type AssistantConversation, type AssistantThread } from '../../../../api/generated';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  listPetsOptions,
  askAssistantMutation,
  deleteAssistantConversationMutation,
  getAssistantConversationOptions,
  getAssistantConversationQueryKey,
  listAssistantConversationsOptions,
  listAssistantConversationsQueryKey,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../api/queryClient';
import { ownerPath } from '../../../../app/paths';

export function AssistantPage() {
  const { clinicSlug = '', conversationId: rawConversationId } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const phone = usePhone();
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
    void navigate(ownerPath.assistant(clinicSlug, forPetId));
  }

  function open(conversation: AssistantConversation) {
    setHistoryOpen(false);
    void navigate(ownerPath.chat(clinicSlug, conversation.id));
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
      if (!conversationId) void navigate(ownerPath.chat(clinicSlug, reply.conversationId), { replace: true });
    } catch (error) {
      setFailure({ key, question, message: errorMessage(error, 'The assistant is unavailable. Try again.') });
    } finally {
      setPending(null);
    }
  }

  function closeDelete() {
    setDeleting(null);
    remove.reset();
  }

  function confirmDelete() {
    if (!deleting) return;
    const removed = deleting;
    remove.mutate(
      { path: { id: removed.id } },
      {
        onSuccess: () => {
          if (removed.id === conversationId)
            void navigate(ownerPath.assistant(clinicSlug, removed.petId), { replace: true });
          closeDelete();
        },
      },
    );
  }

  function onBook(reply: ChatReply) {
    if (!chosen) return;
    const duration = reply.suggestedAppointment?.durationMinutes ?? 30;
    void navigate(ownerPath.book(clinicSlug, { petId: chosen.id, duration }));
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
                to={ownerPath.pets(clinicSlug)}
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
              recordsHref={ownerPath.pet(clinicSlug, chosen.id, 'records')}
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
        error={remove.error}
        onConfirm={confirmDelete}
        onClose={closeDelete}
      />
    </Box>
  );
}
