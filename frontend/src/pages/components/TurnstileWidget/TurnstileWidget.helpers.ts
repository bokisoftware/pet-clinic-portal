import { SCRIPT_URL } from './TurnstileWidget.constants';
import type { ScriptState, Turnstile } from './TurnstileWidget.types';

export function isTurnstile(value: unknown): value is Turnstile {
  return typeof value === 'object' && value !== null && 'render' in value && 'remove' in value;
}

const script: ScriptState = { loading: null };

export function loadTurnstile(): Promise<Turnstile> {
  script.loading ??= new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = SCRIPT_URL;
    tag.async = true;
    tag.onload = () => {
      const api: unknown = Reflect.get(window, 'turnstile');
      if (isTurnstile(api)) resolve(api);
      else reject(new Error('Turnstile did not load'));
    };
    tag.onerror = () => {
      script.loading = null;
      reject(new Error('Turnstile did not load'));
    };
    document.head.appendChild(tag);
  });
  return script.loading;
}
