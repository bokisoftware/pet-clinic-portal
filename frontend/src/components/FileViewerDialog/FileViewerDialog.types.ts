export type Props = {
  open: boolean;
  title: string;
  subtitle?: string | undefined;
  kind: 'image' | 'pdf';
  load: () => Promise<string>;
  filename: string;
  onClose: () => void;
};
