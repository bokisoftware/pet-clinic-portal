export type Props = {
  label: string;
  title: string;
  filename: string;
  load: () => Promise<Blob>;
  testId: string;
  variant?: 'outlined' | 'text' | undefined;
};
