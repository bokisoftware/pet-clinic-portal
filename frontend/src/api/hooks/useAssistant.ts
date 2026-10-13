import { useMutation } from '@tanstack/react-query'
import { api, unwrap } from '../client'
import type { AssistantReply } from '../types'

/** One line of the assistant conversation, kept in page state (section 18.4: local component state). */
export type ChatMessage =
  { id: string; role: 'user'; text: string } | { id: string; role: 'assistant'; reply: AssistantReply }

export function useAskAssistant(petId: string) {
  return useMutation({
    mutationFn: async (question: string) =>
      unwrap(
        await api.POST('/api/v1/pets/{id}/assistant', {
          params: { path: { id: petId } },
          body: { question },
        }),
      ),
  })
}
