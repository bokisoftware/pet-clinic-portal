import type { vi } from 'vitest';
export type Callback = (entries: { contentRect: { width: number } }[]) => void;

export type FakeObserver = { callback: Callback; disconnect: ReturnType<typeof vi.fn> };
