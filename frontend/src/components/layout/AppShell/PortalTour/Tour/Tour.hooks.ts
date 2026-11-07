import { useEffect, useState } from 'react';
import type { Box } from './Tour.types';
import { FIND_ATTEMPTS, FIND_INTERVAL_MS } from './Tour.constants';
import { boxOf } from './Tour.helpers';

export function useTourTarget(selector: string | null | undefined) {
  const [anchor, setAnchor] = useState<Element | null>(null);
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    if (!selector) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      const found = [...document.querySelectorAll(selector)].find((el) => el.getClientRects().length > 0);
      if (found || attempts >= FIND_ATTEMPTS) {
        window.clearInterval(timer);
        if (found) found.scrollIntoView?.({ block: 'nearest' });
        setAnchor(found ?? null);
        setBox(boxOf(found ?? null));
      }
    }, FIND_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [selector]);

  useEffect(() => {
    if (!anchor) return;
    const follow = () => setBox(boxOf(anchor));
    window.addEventListener('resize', follow);
    window.addEventListener('scroll', follow, true);
    return () => {
      window.removeEventListener('resize', follow);
      window.removeEventListener('scroll', follow, true);
    };
  }, [anchor]);

  return { anchor, box };
}

export function useEscape(onEscape: () => void) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onEscape();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onEscape]);
}
