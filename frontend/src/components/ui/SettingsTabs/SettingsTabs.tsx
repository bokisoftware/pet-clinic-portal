import './SettingsTabs.css';
import Stack from '@mui/material/Stack';
import { TabBar } from '../TabBar';
import { useTab } from '../TabBar/TabBar';
import type { ReactNode } from 'react';
import type { TabItem } from '../TabBar/TabBar';

type SettingsTab<T extends string> = TabItem<T> & { content: ReactNode };

export type Props<T extends string> = { tabs: readonly SettingsTab<T>[]; label: string };

export function SettingsTabs<T extends string>({ tabs, label }: Props<T>) {
  const current = useTab(tabs, 'tab');
  return (
    <div className="settings-tabs">
      <TabBar tabs={tabs} label={label} />
      {tabs.map((tab) => (
        <Stack
          key={tab.value}
          className="settings-panel"
          role="tabpanel"
          aria-label={tab.label}
          hidden={tab.value !== current}
          data-testid={`settings-panel-${tab.value}`}
        >
          {tab.content}
        </Stack>
      ))}
    </div>
  );
}
