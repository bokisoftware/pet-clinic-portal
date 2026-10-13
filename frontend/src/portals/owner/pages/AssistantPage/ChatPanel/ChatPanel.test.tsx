import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../test-utils/render'
import type { ChatMessage } from '../../../../../api/hooks/useAssistant'
import { ChatPanel } from './ChatPanel'

describe('ChatPanel', () => {
  it('submits a trimmed question and clears the input', async () => {
    const onAsk = vi.fn()
    renderWithProviders(<ChatPanel messages={[]} busy={false} error={null} onAsk={onAsk} onBook={vi.fn()} />)
    expect(screen.getByTestId('assistant-send-button')).toBeDisabled()
    await userEvent.type(screen.getByTestId('assistant-question-input'), '  Why is he itchy?  ')
    await userEvent.click(screen.getByTestId('assistant-send-button'))
    expect(onAsk).toHaveBeenCalledWith('Why is he itchy?')
    expect(screen.getByTestId('assistant-question-input')).toHaveValue('')
  })

  it('renders answers with citations and a booking button only when suggested', async () => {
    const onBook = vi.fn()
    const messages: ChatMessage[] = [
      { id: '1', role: 'user', text: 'Should I book?' },
      {
        id: '2',
        role: 'assistant',
        reply: {
          answer: 'Yes.',
          citations: [{ articleId: 'a1', label: 'Dog ears' }],
          suggestedAppointment: { urgency: 'soon', durationMinutes: 30 },
        },
      },
      { id: '3', role: 'assistant', reply: { answer: 'No.', citations: [] } },
    ]
    renderWithProviders(
      <ChatPanel messages={messages} busy={false} error={null} onAsk={vi.fn()} onBook={onBook} />,
    )
    expect(screen.getAllByTestId('assistant-message')).toHaveLength(3)
    expect(screen.getByTestId('citation-item')).toHaveTextContent('Dog ears')
    expect(screen.getAllByTestId('book-suggested-button')).toHaveLength(1)
    await userEvent.click(screen.getByTestId('book-suggested-button'))
    expect(onBook).toHaveBeenCalledWith(messages[1]!.role === 'assistant' ? messages[1]!.reply : undefined)
  })
})
