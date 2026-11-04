import type { ConversationDetail } from '../../api/generated/portal';

export type Props = {
  open: boolean;
  title: string;
  pets: { id: string; name: string }[];
  petId?: string | undefined;
  ownerId?: string | undefined;
  onClose: () => void;
  onStarted: (detail: ConversationDetail) => void;
};

export type Values = { subject: string; petId: string; body: string };
