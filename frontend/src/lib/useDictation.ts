import { useCallback, useEffect, useRef, useState } from 'react';

export interface SpeechAlternativeLike {
  transcript: string;
}

export interface SpeechResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechAlternativeLike;
}

export interface SpeechResultListLike {
  length: number;
  [index: number]: SpeechResultLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechResultListLike;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export function speechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export type Transcript = { final: string; interim: string };

export function transcriptOf(event: SpeechRecognitionEventLike): Transcript {
  let final = '';
  let interim = '';
  for (let i = 0; i < event.results.length; i++) {
    const result = event.results[i];
    const text = result?.[0]?.transcript ?? '';
    if (result?.isFinal) final += text;
    else interim += text;
  }
  return { final: final.trim(), interim: interim.trim() };
}

export function appendSpeech(base: string, transcript: Transcript): string {
  const spoken = [transcript.final, transcript.interim].filter(Boolean).join(' ');
  if (!spoken) return base;
  const trimmed = base.trimEnd();
  return trimmed ? `${trimmed} ${spoken}` : spoken;
}

const ERROR_TEXT: Record<string, string> = {
  'not-allowed': 'Microphone access was refused.',
  'service-not-allowed': 'Microphone access was refused.',
  'audio-capture': 'No microphone was found.',
  network: 'Speech recognition needs a network connection.',
  'no-speech': 'No speech was heard.',
};

export function dictationErrorText(code: string): string {
  return ERROR_TEXT[code] ?? 'Dictation stopped.';
}

export type Dictation = {
  supported: boolean;
  listening: boolean;
  error: string | null;
  start: () => void;
  stop: () => void;
};

export function useDictation(onTranscript: (transcript: Transcript) => void): Dictation {
  const constructor = speechRecognitionConstructor();
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const latest = useRef(onTranscript);

  useEffect(() => {
    latest.current = onTranscript;
  }, [onTranscript]);

  const stop = useCallback(() => {
    recognition.current?.stop();
  }, []);

  const start = useCallback(() => {
    if (!constructor || recognition.current) return;
    const session = new constructor();
    session.lang = navigator.language;
    session.continuous = true;
    session.interimResults = true;
    session.onresult = (event) => latest.current(transcriptOf(event));
    session.onerror = (event) => {
      if (event.error !== 'aborted') setError(dictationErrorText(event.error));
    };
    session.onend = () => {
      if (recognition.current === session) recognition.current = null;
      setListening(false);
    };
    recognition.current = session;
    setError(null);
    setListening(true);
    session.start();
  }, [constructor]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, [stop]);

  return { supported: constructor !== null, listening, error, start, stop };
}
