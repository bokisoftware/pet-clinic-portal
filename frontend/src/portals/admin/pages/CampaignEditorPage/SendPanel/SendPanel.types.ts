export type SendMode = 'now' | 'later';

export type Props = {
  scheduledAt: string | null;
  mode: SendMode;
  onMode: (mode: SendMode) => void;
  when: string;
  onWhen: (when: string) => void;
  bounds: { min: string; max: string };
  whenError: string | undefined;
  busy: boolean;
  onSend: () => void;
  onCancel: () => void;
};
