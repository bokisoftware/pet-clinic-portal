import type { ChangeEvent, Ref } from 'react';

export type Mode = 'write' | 'preview';

export type Props = {
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onBlur: () => void;
  inputRef: Ref<HTMLInputElement>;
  error?: string | undefined;
  canDraft: boolean;
  drafting: boolean;
  draftError: string | null;
  onDraft: () => void;
};
