export type TourStep = {
  target: string | null;
  title: string;
  body: string;
  inMenu?: boolean;
  demoBody?: string;
  demoOnly?: boolean;
  realOnly?: boolean;
  managerOnly?: boolean;
};
