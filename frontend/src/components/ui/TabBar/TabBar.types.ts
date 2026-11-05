export type TabItem<T extends string> = { value: T; label: string; testId?: string };

export type Props<T extends string> = { tabs: readonly TabItem<T>[]; param?: string; label: string };
