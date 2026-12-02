import { useEffect, useEffectEvent, useState } from 'react';

export function useDebouncedValue<T>(value: T, key: string, delayMs: number): T {
  const [settled, setSettled] = useState({ key, value });
  const settle = useEffectEvent(() => setSettled({ key, value }));

  useEffect(() => {
    if (key === settled.key) return;
    const timer = setTimeout(settle, delayMs);
    return () => clearTimeout(timer);
  }, [key, settled.key, delayMs]);

  return settled.value;
}
