import type { Turnstile } from './TurnstileWidget.types';

export function isTurnstile(value: unknown): value is Turnstile {
  return typeof value === 'object' && value !== null && 'render' in value && 'remove' in value;
}
