import { useSearchParams } from 'react-router';
import type { TabItem } from './TabBar.types';

export function useTab<T extends string>(tabs: readonly TabItem<T>[], param = 'tab'): T {
  const [params] = useSearchParams();
  const requested = params.get(param);
  const fallback = tabs[0];
  if (!fallback) throw new Error('useTab needs at least one tab');
  return tabs.find((tab) => tab.value === requested)?.value ?? fallback.value;
}
