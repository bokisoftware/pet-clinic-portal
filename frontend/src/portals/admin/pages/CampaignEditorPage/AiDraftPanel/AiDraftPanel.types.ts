export type Props = {
  goal: string;
  onGoal: (goal: string) => void;
  onDraft: () => void;
  drafting: boolean;
  error: string | null;
};
