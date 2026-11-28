export type Tracker = {
  track: (fill: (page: Record<string, unknown>) => Record<string, unknown>) => void;
};

export type TrackedMatch = { route: { path?: string | undefined } };
