import './TurnstileWidget.css';
import { useEffect, useEffectEvent, useRef } from 'react';

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

function isTurnstile(value: unknown): value is Turnstile {
  return typeof value === 'object' && value !== null && 'render' in value && 'remove' in value;
}

const script: ScriptState = { loading: null };

function loadTurnstile(): Promise<Turnstile> {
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

export type Props = { siteKey: string; onToken: (token: string | null) => void };

type RenderOptions = {
  sitekey: string;
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
};

export type Turnstile = {
  render(element: HTMLElement, options: RenderOptions): string;
  remove(id: string): void;
};

type ScriptState = { loading: Promise<Turnstile> | null };

export function TurnstileWidget({ siteKey, onToken }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const report = useEffectEvent(onToken);

  useEffect(() => {
    let widget: string | null = null;
    let api: Turnstile | null = null;
    let cancelled = false;
    loadTurnstile()
      .then((loaded) => {
        if (cancelled || !host.current) return;
        api = loaded;
        widget = loaded.render(host.current, {
          sitekey: siteKey,
          callback: (token) => report(token),
          'expired-callback': () => report(null),
          'error-callback': () => report(null),
        });
      })
      .catch(() => report(null));
    return () => {
      cancelled = true;
      if (api && widget) api.remove(widget);
    };
  }, [siteKey]);

  return <div className="turnstile-widget" ref={host} data-testid="turnstile-widget" />;
}
