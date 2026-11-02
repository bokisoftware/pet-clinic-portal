import './AssistantPage.css';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router';
import { errorMessage } from '../../../../api/client';
import { conversationHistory, useAskAssistant, type ChatMessage } from '../../../../api/hooks/useAssistant';
import { usePets } from '../../../../api/hooks/usePets';
import type { AssistantReply } from '../../../../api/types';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { EmptyState } from '../../../../components/EmptyState';
import { PageHeader } from '../../../../components/PageHeader';
import { PetAvatar } from '../../../../components/PetAvatar';
import { ChatPanel } from './ChatPanel';
import { toShortId, toUuid } from '../../../../lib/ids';
import { DemoWarning } from '../../../../components/DemoWarning';
import { markScenarioStep } from '../../../../lib/scenarios';

type Conversations = Record<string, ChatMessage[]>;

export function AssistantPage() {
  const { clinicSlug = '' } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const pets = usePets();
  const [petId, setPetId] = useState(toUuid(search.get('petId') ?? ''));
  const chosen = pets.data?.find((pet) => pet.id === petId) ?? pets.data?.[0];
  const ask = useAskAssistant();
  const [conversations, setConversations] = useState<Conversations>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<Record<string, boolean>>({});

  function append(forPet: string, message: ChatMessage) {
    setConversations((current) => ({ ...current, [forPet]: [...(current[forPet] ?? []), message] }));
  }

  async function onAsk(question: string) {
    if (!chosen) return;
    const forPet = chosen.id;
    const history = conversationHistory(conversations[forPet] ?? []);
    setErrors((current) => ({ ...current, [forPet]: '' }));
    append(forPet, { id: `${Date.now()}-q`, role: 'user', text: question });
    setPending((current) => ({ ...current, [forPet]: true }));
    try {
      const reply = await ask.mutateAsync({ petId: forPet, question, history });
      markScenarioStep('assistant.asked');
      append(forPet, { id: `${Date.now()}-a`, role: 'assistant', reply, question });
    } catch (error) {
      const message = errorMessage(error, 'The assistant is unavailable. Try again.');
      setErrors((current) => ({ ...current, [forPet]: message }));
    } finally {
      setPending((current) => ({ ...current, [forPet]: false }));
    }
  }

  function onBook(reply: AssistantReply) {
    if (!chosen) return;
    const duration = reply.suggestedAppointment?.durationMinutes ?? 30;
    void navigate(
      `/portal/${clinicSlug}/appointments/new?petId=${toShortId(chosen.id)}&duration=${duration}`,
    );
  }

  return (
    <Box component="section" className="assistant-page" data-testid="assistant-page">
      <PageHeader title="Assistant">
        {pets.isSuccess && pets.data.length > 1 && chosen && (
          <ToggleButtonGroup
            className="assistant-pet-picker"
            exclusive
            size="small"
            value={chosen.id}
            onChange={(_, value: string | null) => value && setPetId(value)}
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
        <ChatPanel
          key={chosen.id}
          petName={chosen.name}
          recordsHref={`/portal/${clinicSlug}/pets/${toShortId(chosen.id)}?tab=records`}
          messages={conversations[chosen.id] ?? []}
          busy={pending[chosen.id] === true}
          error={errors[chosen.id] || null}
          onAsk={(question) => void onAsk(question)}
          onBook={onBook}
        />
      )}
    </Box>
  );
}
