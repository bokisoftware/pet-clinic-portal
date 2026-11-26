import type { ReactNode } from 'react';
import type { TabItem } from '../TabBar/TabBar.types';

export type SettingsTab<T extends string> = TabItem<T> & { content: ReactNode };

export type Props<T extends string> = { tabs: readonly SettingsTab<T>[]; label: string };
