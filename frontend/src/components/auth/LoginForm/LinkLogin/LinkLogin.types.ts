export type Props = {
  email: string;
  onEmail: (email: string) => void;
  clinicSlug?: string | undefined;
  disabled?: boolean;
};
