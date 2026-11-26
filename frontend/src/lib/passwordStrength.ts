import type { Judge, PasswordVerdict } from './passwordStrength.types';

export const MIN_PASSWORD_SCORE = 3;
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

export function passwordJudge(): Promise<Judge> {
  judge ??= load();
  return judge;
}

export async function judgePassword(
  password: string,
  related: readonly string[] = [],
): Promise<PasswordVerdict> {
  return (await passwordJudge())(password, related);
}
