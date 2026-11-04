export type TourPortal = 'owner' | 'vet' | 'admin';

export type TourStep = {
  target: string | null;
  title: string;
  body: string;
  inMenu?: boolean;
  demoOnly?: boolean;
  managerOnly?: boolean;
};
