import { zxcvbn, zxcvbnOptions } from '@zxcvbn-ts/core';
import * as common from '@zxcvbn-ts/language-common';
import * as english from '@zxcvbn-ts/language-en';
import { ValidationError } from '../http/errors.js';

export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;
export const MIN_PASSWORD_SCORE = 3;
const FALLBACK_ADVICE = 'Use a longer password that is not a common word, name or pattern.';

zxcvbnOptions.setOptions({
  translations: english.translations,
  graphs: common.adjacencyGraphs,
  dictionary: { ...common.dictionary, ...english.dictionary },
});

export type PasswordVerdict = { strong: boolean; advice: string };

export function judgePassword(password: string, related: readonly string[] = []): PasswordVerdict {
  const words = related.flatMap((value) => value.toLowerCase().split(/[^a-z0-9]+/)).filter(Boolean);
  const result = zxcvbn(password, words);
  const advice = result.feedback.warning ?? result.feedback.suggestions[0] ?? FALLBACK_ADVICE;
  return { strong: result.score >= MIN_PASSWORD_SCORE, advice: advice || FALLBACK_ADVICE };
}

export function assertStrongPassword(password: string, path: string, related: readonly string[] = []): void {
  const verdict = judgePassword(password, related);
  if (!verdict.strong)
    throw new ValidationError('This password is too easy to guess', [
      { path, message: `Too easy to guess. ${verdict.advice}` },
    ]);
}
