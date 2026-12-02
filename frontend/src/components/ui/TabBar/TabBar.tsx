import './TabBar.css';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { useSearchParams } from 'react-router';

export function useTab<T extends string>(tabs: readonly TabItem<T>[], param = 'tab'): T {
  const [params] = useSearchParams();
  const requested = params.get(param);
  const fallback = tabs[0];
  if (!fallback) throw new Error('useTab needs at least one tab');
  return tabs.find((tab) => tab.value === requested)?.value ?? fallback.value;
}

export type TabItem<T extends string> = { value: T; label: string; testId?: string };

export type Props<T extends string> = { tabs: readonly TabItem<T>[]; param?: string; label: string };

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
