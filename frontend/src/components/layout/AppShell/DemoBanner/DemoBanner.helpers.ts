import type { DemoSession } from '../../../../api/generated';

export function aiLabel(session: DemoSession | undefined): string | null {
  if (!session) return null;
  return session.aiExhausted ? 'AI used up' : `${session.aiCallsLeft} AI requests left`;
}
