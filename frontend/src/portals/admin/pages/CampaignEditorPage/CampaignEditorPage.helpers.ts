import type { TestSendResult } from '../../../../api/generated';
import { formatDateTime } from '../../../../lib/format';

export function testNotice(result: TestSendResult): string {
  if (result.email && result.inApp) return `Test sent to ${result.email} and to your notifications`;
  if (result.email) return `Test sent to ${result.email}`;
  if (result.inApp) return 'Test sent to your notifications';
  return 'Nothing was sent: your account has no email address.';
}

export function sendMessage(count: number, when: string | null): string {
  const owners = `${count} ${count === 1 ? 'pet owner' : 'pet owners'}`;
  const at = when ? new Date(when) : null;
  return at && !Number.isNaN(at.getTime())
    ? `It goes to ${owners} on ${formatDateTime(at.toISOString())}.`
    : `It goes to ${owners}.`;
}
