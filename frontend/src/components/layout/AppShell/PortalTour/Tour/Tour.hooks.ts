import { useEffect, useState } from 'react';
import type { Box } from './Tour.types';
import { FIND_ATTEMPTS, FIND_INTERVAL_MS, SETTLED_FRAMES } from './Tour.constants';
import { boxOf, sameBox } from './Tour.helpers';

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
    let frame = 0;
    let still = 0;
    let last = boxOf(anchor);
    const settle = () => {
      const now = boxOf(anchor);
      if (sameBox(now, last)) still += 1;
      else {
        still = 0;
        last = now;
        setBox(now);
      }
      if (still < SETTLED_FRAMES) frame = window.requestAnimationFrame(settle);
    };
    const resettle = () => {
      window.cancelAnimationFrame(frame);
      still = 0;
      frame = window.requestAnimationFrame(settle);
    };
    resettle();
    window.addEventListener('resize', follow);
    window.addEventListener('scroll', follow, true);
    document.addEventListener('transitionend', resettle, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', follow);
      window.removeEventListener('scroll', follow, true);
      document.removeEventListener('transitionend', resettle, true);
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
