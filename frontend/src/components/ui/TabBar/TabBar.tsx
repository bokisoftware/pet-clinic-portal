import './TabBar.css';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { useSearchParams } from 'react-router';
import { useTab } from './TabBar.hooks';
import type { Props } from './TabBar.types';

export function TabBar<T extends string>({ tabs, param = 'tab', label }: Props<T>) {
  const [params, setParams] = useSearchParams();
  const current = useTab(tabs, param);
  return (
    <Tabs
      className="tab-bar"
      value={current}
      variant="scrollable"
      scrollButtons="auto"
      allowScrollButtonsMobile
      aria-label={label}
      onChange={(_, value: T) => {
        const next = new URLSearchParams(params);
        next.delete('q');
        next.delete('sort');
        next.delete('page');
        if (value === tabs[0]?.value) next.delete(param);
        else next.set(param, value);
        setParams(next, { replace: true });
      }}
    >
      {tabs.map((tab) => (
        <Tab key={tab.value} value={tab.value} label={tab.label} data-testid={tab.testId} />
      ))}
    </Tabs>
  );
}
