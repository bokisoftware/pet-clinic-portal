import { toNestErrors } from '@hookform/resolvers';
import type { FieldError, FieldValues, Path, Resolver } from 'react-hook-form';

export function strongPassword<TValues extends FieldValues>(
  resolver: Resolver<TValues>,
  field: Path<TValues>,
  relatedOf: (values: TValues) => readonly string[] = () => [],
): Resolver<TValues> {
  return async (values, context, options) => {
    const checked = await resolver(values, context, options);
    const password: unknown = values[field];
    if (field in checked.errors || typeof password !== 'string' || password === '') return checked;
    const verdict = await judgePassword(password, relatedOf(values));
    if (verdict.strong) return checked;
    const weak: Record<string, FieldError> = {
      [field]: { type: 'weak', message: `Too easy to guess. ${verdict.advice}` },
    };
    return { values: {}, errors: Object.assign(toNestErrors<TValues>(weak, options), checked.errors) };
  };
}
export type PasswordVerdict = { score: number; strong: boolean; advice: string };

type Judge = (password: string, related: readonly string[]) => PasswordVerdict;

const MIN_PASSWORD_SCORE = 3;
export const MAX_PASSWORD_SCORE = 4;
const FALLBACK_ADVICE = 'Use a longer password that is not a common word, name or pattern.';

let judge: Promise<Judge> | null = null;

async function load(): Promise<Judge> {
  const [{ zxcvbn, zxcvbnOptions }, common, english] = await Promise.all([
    import('@zxcvbn-ts/core'),
    import('@zxcvbn-ts/language-common'),
    import('@zxcvbn-ts/language-en'),
  ]);
  zxcvbnOptions.setOptions({
    translations: english.translations,
    graphs: common.adjacencyGraphs,
    dictionary: { ...common.dictionary, ...english.dictionary },
  });
  return (password, related) => {
    const words = related.flatMap((value) => value.toLowerCase().split(/[^a-z0-9]+/)).filter(Boolean);
    const result = zxcvbn(password, words);
    const advice = result.feedback.warning ?? result.feedback.suggestions[0] ?? FALLBACK_ADVICE;
    return {
      score: result.score,
      strong: result.score >= MIN_PASSWORD_SCORE,
      advice: advice || FALLBACK_ADVICE,
    };
  };
}

function passwordJudge(): Promise<Judge> {
  judge ??= load();
  return judge;
}

export async function judgePassword(
  password: string,
  related: readonly string[] = [],
): Promise<PasswordVerdict> {
  return (await passwordJudge())(password, related);
}
