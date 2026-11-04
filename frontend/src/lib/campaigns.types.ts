import type { Tone } from './status.types';
export type LinkTarget = { kind: 'app'; path: string } | { kind: 'external'; url: string };

export type StatusLook = { label: string; tone: Tone };
