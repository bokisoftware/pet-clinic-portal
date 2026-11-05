import './TurnstileWidget.css';
import { useEffect, useEffectEvent, useRef } from 'react';
import type { Props, Turnstile } from './TurnstileWidget.types';
import { loadTurnstile } from './TurnstileWidget.helpers';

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
