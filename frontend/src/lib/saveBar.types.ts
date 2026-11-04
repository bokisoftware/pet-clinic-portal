export type SaveBarSection = {
  dirty: boolean;
  save: () => Promise<boolean>;
  discard: () => void;
};

export type SaveBarApi = { report: (id: string, section: SaveBarSection | null) => void };
