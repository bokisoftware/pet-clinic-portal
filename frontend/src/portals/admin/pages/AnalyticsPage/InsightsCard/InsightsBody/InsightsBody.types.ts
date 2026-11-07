import type { AnalyticsInsights } from '../../../../../../api/generated';

export type Props = {
  insights: AnalyticsInsights;
  regenerateFailed: boolean;
  highlight: string | null;
  onSelect: (figure: string) => void;
  onAsk: (question: string) => void;
  askDisabled: boolean;
};
