import { useEffect, type RefObject } from 'react';

const END_SLACK = 24;

function distanceToEnd(element: HTMLElement): number {
  return element.scrollHeight - element.clientHeight - element.scrollTop;
}

export function useStayAtEnd(ref: RefObject<HTMLElement | null>, resetKey?: unknown): void {
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    let atEnd = distanceToEnd(element) <= END_SLACK;
    let lastHeight = element.clientHeight;
    const onScroll = () => {
      atEnd = distanceToEnd(element) <= END_SLACK;
    };
    const observer = new ResizeObserver(() => {
      const height = element.clientHeight;
      const shrunk = height < lastHeight;
      lastHeight = height;
      if (shrunk && atEnd) element.scrollTop = element.scrollHeight;
    });
    element.addEventListener('scroll', onScroll, { passive: true });
    observer.observe(element);
    return () => {
      element.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, [ref, resetKey]);
}
