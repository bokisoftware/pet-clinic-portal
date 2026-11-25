import type { AiFeature } from '../../../../api/generated';

export type Props = { conversationId: string; feature: AiFeature; onPick: (text: string) => void };
