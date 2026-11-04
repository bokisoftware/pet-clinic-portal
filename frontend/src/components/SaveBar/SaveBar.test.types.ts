export type Persist = (values: { name: string }) => Promise<void>;

export type NameSectionProps = { id: string; initial: string; persist: Persist };

export type PageProps = { profile: Persist; hours: Persist };
