import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { SpeechRecognitionLike } from '../../../../../lib/useDictation.types';
import { renderWithProviders } from '../../../../../test-utils/render';
import { appointment } from '../../../../../test-utils/vet-fixtures';
import { toDraft } from './VisitNotesEditor.helpers';
import { VisitNotesEditor } from './VisitNotesEditor';
import type { TranscriptPart } from './VisitNotesEditor.test.types';

class StubRecognition implements SpeechRecognitionLike {
  static instances: StubRecognition[] = [];
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: SpeechRecognitionLike['onresult'] = null;
  onerror: SpeechRecognitionLike['onerror'] = null;
  onend: SpeechRecognitionLike['onend'] = null;
  stopped = 0;

  constructor() {
    StubRecognition.instances.push(this);
  }

  start() {}

  stop() {
    this.stopped += 1;
    this.onend?.();
  }

  speak(parts: TranscriptPart[]) {
    const results = parts.map((part) => ({ isFinal: part.isFinal, length: 1, 0: { transcript: part.text } }));
    this.onresult?.({ resultIndex: 0, results: { ...results, length: results.length } });
  }
}

describe('VisitNotesEditor', () => {
  afterEach(() => {
    delete window.SpeechRecognition;
    StubRecognition.instances = [];
  });

  it('maps a structured draft into editable strings', () => {
    expect(
      toDraft({
        diagnosis: 'Otitis',
        medications: [{ name: 'Drops', dosage: '5/day', durationDays: 7 }],
        followUpAt: '2026-07-01',
      }),
    ).toEqual({
      diagnosis: 'Otitis',
      medications: [{ name: 'Drops', dosage: '5/day', durationDays: '7' }],
      followUpAt: '2026-07-01',
    });
    expect(toDraft({ diagnosis: 'x', medications: [] }).followUpAt).toBe('');
  });

  it('hides the dictation button when the browser has no speech recognition', () => {
    renderWithProviders(<VisitNotesEditor appointment={appointment('a1')} />);
    expect(screen.queryByTestId('dictate-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('visit-notes-input')).toBeInTheDocument();
  });

  it('dictates into the raw notes after what was typed, shows Listening, and stops on the second press', async () => {
    window.SpeechRecognition = StubRecognition;
    renderWithProviders(<VisitNotesEditor appointment={appointment('a1')} />);
    const user = userEvent.setup();
    await user.type(screen.getByTestId('visit-notes-input'), 'Day 2.');
    await user.click(screen.getByTestId('dictate-button'));
    expect(screen.getByTestId('dictate-button')).toHaveTextContent('Listening');
    expect(screen.getByTestId('dictate-button')).toHaveAttribute('aria-pressed', 'true');
    const session = StubRecognition.instances[0]!;
    session.speak([
      { text: 'Bar eating ', isFinal: true },
      { text: 'well', isFinal: false },
    ]);
    expect(await screen.findByDisplayValue('Day 2. Bar eating well')).toBeInTheDocument();
    session.speak([{ text: 'Bar eating well.', isFinal: true }]);
    expect(await screen.findByDisplayValue('Day 2. Bar eating well.')).toBeInTheDocument();
    await user.click(screen.getByTestId('dictate-button'));
    expect(session.stopped).toBe(1);
    expect(screen.getByTestId('dictate-button')).toHaveTextContent('Dictate');
    expect(screen.getByTestId('dictate-button')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('refine-with-ai-button')).toBeEnabled();
  });

  it('tells the vet when the microphone was refused', async () => {
    window.SpeechRecognition = StubRecognition;
    renderWithProviders(<VisitNotesEditor appointment={appointment('a1')} />);
    await userEvent.setup().click(screen.getByTestId('dictate-button'));
    StubRecognition.instances[0]!.onerror?.({ error: 'not-allowed' });
    expect(await screen.findByTestId('dictation-error')).toHaveTextContent('Microphone access was refused.');
  });
});
