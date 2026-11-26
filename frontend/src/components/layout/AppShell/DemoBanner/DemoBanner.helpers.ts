import type { DemoSession } from '../../../../api/generated';

const AI_LEFT_SHOWN_FROM = 5;

export function aiLabel(session: DemoSession | undefined): string | null {
  if (!session) return null;
  if (!session.aiExhausted && session.aiCallsLeft > AI_LEFT_SHOWN_FROM) return null;
  return session.aiExhausted ? 'AI used up' : `${session.aiCallsLeft} AI requests left`;
}
