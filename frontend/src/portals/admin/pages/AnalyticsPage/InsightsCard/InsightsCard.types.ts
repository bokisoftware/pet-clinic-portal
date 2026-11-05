import type { AnalyticsInsights } from '../../../../../api/generated';

export type Props = {
  insights: AnalyticsInsights | undefined;
  loading: boolean;
  error: boolean;
  regenerating: boolean;
  regenerateFailed: boolean;
  onRetry: () => void;
  onRegenerate: () => void;
  highlight: string | null;
  onSelect: (figure: string) => void;
  onAsk: (question: string) => void;
  askDisabled: boolean;
};
