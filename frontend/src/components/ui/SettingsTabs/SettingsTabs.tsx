import './SettingsTabs.css';
import Stack from '@mui/material/Stack';
import { TabBar } from '../TabBar';
import { useTab } from '../TabBar/TabBar.hooks';
import type { Props } from './SettingsTabs.types';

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
