export type Props = {
  lines: string[] | undefined;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  className?: string;
};
