import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../test-utils/render';
import { conversationHistory, type ChatMessage } from '../../../../../api/hooks/useAssistant';
import { ChatPanel } from './ChatPanel';

describe('ChatPanel', () => {
  it('submits a trimmed question and clears the input', async () => {
    const onAsk = vi.fn();
    renderWithProviders(
      <ChatPanel petName="Max" messages={[]} busy={false} error={null} onAsk={onAsk} onBook={vi.fn()} />,
    );
    expect(screen.getByTestId('assistant-send-button')).toBeDisabled();
    await userEvent.type(screen.getByTestId('assistant-question-input'), '  Why is he itchy?  ');
    await userEvent.click(screen.getByTestId('assistant-send-button'));
    expect(onAsk).toHaveBeenCalledWith('Why is he itchy?');
    expect(screen.getByTestId('assistant-question-input')).toHaveValue('');
  });

  it('renders answers with citations and a booking button only when suggested', async () => {
    const onBook = vi.fn();
    const messages: ChatMessage[] = [
      { id: '1', role: 'user', text: 'Should I book?' },
      {
        id: '2',
        role: 'assistant',
        question: 'Should I book?',
        reply: {
          answer: 'Yes.',
          citations: [{ articleId: 'a1', label: 'Dog ears' }],
          suggestedAppointment: { urgency: 'soon', durationMinutes: 30 },
        },
      },
      { id: '3', role: 'assistant', question: 'And now?', reply: { answer: 'No.', citations: [] } },
    ];
    renderWithProviders(
      <ChatPanel
        petName="Max"
        messages={messages}
        busy={false}
        error={null}
        onAsk={vi.fn()}
        onBook={onBook}
      />,
    );
    expect(screen.getAllByTestId('assistant-message')).toHaveLength(3);
    expect(screen.getByTestId('citation-item')).toHaveTextContent('Dog ears');
    expect(screen.getAllByTestId('book-suggested-button')).toHaveLength(1);
    await userEvent.click(screen.getByTestId('book-suggested-button'));
    expect(onBook).toHaveBeenCalledWith(messages[1]!.role === 'assistant' ? messages[1]!.reply : undefined);
  });

  it('sends with Enter, keeps Shift+Enter for a new line, and offers suggestions when empty', async () => {
    const onAsk = vi.fn();
    renderWithProviders(
      <ChatPanel petName="Max" messages={[]} busy={false} error={null} onAsk={onAsk} onBook={vi.fn()} />,
    );
    const input = screen.getByTestId('assistant-question-input');
    await userEvent.type(input, 'line one{Shift>}{Enter}{/Shift}line two{Enter}');
    expect(onAsk).toHaveBeenCalledWith('line one\nline two');
    await userEvent.click(screen.getAllByTestId('assistant-suggestion')[0]!);
    expect(onAsk).toHaveBeenLastCalledWith('Is Max due for any vaccinations?');
  });
});

describe('conversationHistory', () => {
  it('pairs each answer with its question and keeps the last four turns', () => {
    const messages: ChatMessage[] = Array.from({ length: 6 }, (_, turn): ChatMessage[] => [
      { id: `q${turn}`, role: 'user', text: `q${turn}` },
      {
        id: `a${turn}`,
        role: 'assistant',
        question: `q${turn}`,
        reply: { answer: `a${turn}`, citations: [] },
      },
    ]).flat();
    expect(conversationHistory(messages)).toEqual([
      { question: 'q2', answer: 'a2' },
      { question: 'q3', answer: 'a3' },
      { question: 'q4', answer: 'a4' },
      { question: 'q5', answer: 'a5' },
    ]);
  });
});
