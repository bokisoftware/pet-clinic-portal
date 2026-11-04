import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appendSpeech, dictationErrorText, transcriptOf, useDictation } from './useDictation';
import type { SpeechRecognitionEventLike, SpeechRecognitionLike } from './useDictation.types';
import type { TranscriptPart } from './useDictation.test.types';

class StubRecognition implements SpeechRecognitionLike {
  static instances: StubRecognition[] = [];
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: SpeechRecognitionLike['onresult'] = null;
  onerror: SpeechRecognitionLike['onerror'] = null;
  onend: SpeechRecognitionLike['onend'] = null;
  started = 0;
  stopped = 0;

  constructor() {
    StubRecognition.instances.push(this);
  }

  start() {
    this.started += 1;
  }

  stop() {
    this.stopped += 1;
    this.onend?.();
  }

  speak(parts: TranscriptPart[]) {
    const results = parts.map((part) => ({ isFinal: part.isFinal, length: 1, 0: { transcript: part.text } }));
    this.onresult?.({ resultIndex: 0, results: { ...results, length: results.length } });
  }
}

function installStub() {
  StubRecognition.instances = [];
  window.SpeechRecognition = StubRecognition;
}

describe('useDictation', () => {
  afterEach(() => {
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;
    vi.restoreAllMocks();
  });

  it('reports no support when the browser has no recognition api', () => {
    const { result } = renderHook(() => useDictation(vi.fn()));
    expect(result.current.supported).toBe(false);
    act(() => result.current.start());
    expect(result.current.listening).toBe(false);
  });

  it('starts a continuous session in the browser language, forwards final and interim text, and stops on the second call', () => {
    installStub();
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('sr-RS');
    const onTranscript = vi.fn();
    const { result } = renderHook(() => useDictation(onTranscript));
    expect(result.current.supported).toBe(true);
    act(() => result.current.start());
    const session = StubRecognition.instances[0]!;
    expect(session).toMatchObject({ lang: 'sr-RS', continuous: true, interimResults: true, started: 1 });
    expect(result.current.listening).toBe(true);
    act(() =>
      session.speak([
        { text: 'Bar eating ', isFinal: true },
        { text: 'well', isFinal: false },
      ]),
    );
    expect(onTranscript).toHaveBeenLastCalledWith({ final: 'Bar eating', interim: 'well' });
    act(() => result.current.start());
    expect(StubRecognition.instances).toHaveLength(1);
    act(() => result.current.stop());
    expect(session.stopped).toBe(1);
    expect(result.current.listening).toBe(false);
  });

  it('finds the webkit constructor, stops when the tab is hidden and on unmount, and names errors', () => {
    installStub();
    window.webkitSpeechRecognition = StubRecognition;
    delete window.SpeechRecognition;
    const { result, unmount } = renderHook(() => useDictation(vi.fn()));
    act(() => result.current.start());
    const first = StubRecognition.instances[0]!;
    act(() => first.onerror?.({ error: 'not-allowed' }));
    expect(result.current.error).toBe('Microphone access was refused.');
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(first.stopped).toBe(1);
    expect(result.current.listening).toBe(false);
    act(() => result.current.start());
    expect(result.current.error).toBeNull();
    const second = StubRecognition.instances[1]!;
    unmount();
    expect(second.stopped).toBe(1);
  });

  it('appends speech after the existing notes and maps error codes', () => {
    expect(appendSpeech('', { final: 'Bar', interim: 'eating' })).toBe('Bar eating');
    expect(appendSpeech('Day 2.  ', { final: 'Bar', interim: '' })).toBe('Day 2. Bar');
    expect(appendSpeech('Day 2', { final: '', interim: '' })).toBe('Day 2');
    const event: SpeechRecognitionEventLike = { resultIndex: 0, results: { length: 0 } };
    expect(transcriptOf(event)).toEqual({ final: '', interim: '' });
    expect(dictationErrorText('audio-capture')).toBe('No microphone was found.');
    expect(dictationErrorText('weird')).toBe('Dictation stopped.');
  });
});
