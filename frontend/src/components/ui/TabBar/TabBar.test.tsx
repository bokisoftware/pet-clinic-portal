import { renderHook, screen } from '@testing-library/react';

import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../../testing/router';
import { TabBar } from '.';
import { useTab } from './TabBar';
import type { TabItem } from './TabBar';
import type { ReactNode } from 'react';

export type WrapperProps = { children: ReactNode };

const tabs: TabItem<'overview' | 'team' | 'settings'>[] = [
  { value: 'overview', label: 'Overview', testId: 'tab-overview' },
  { value: 'team', label: 'Team', testId: 'tab-team' },
  { value: 'settings', label: 'Settings' },
];

function Current() {
  return <p data-testid="current">{useTab(tabs)}</p>;
}

describe('useTab', () => {
  it('falls back to the first tab for a missing or unknown value', () => {
    renderRoute(<Current />, { path: '/clinic', route: '/clinic?tab=bogus' });
    expect(screen.getByTestId('current')).toHaveTextContent('overview');
  });

  it('throws when no tabs are given', () => {
    const wrapper = ({ children }: WrapperProps) => <MemoryRouter>{children}</MemoryRouter>;
    expect(() => renderHook(() => useTab([]), { wrapper })).toThrow('useTab needs at least one tab');
  });
});

describe('TabBar', () => {
  it('selects the tab from the URL', () => {
    renderRoute(
      <>
        <TabBar tabs={tabs} label="Clinic sections" />
        <Current />
      </>,
      { path: '/clinic', route: '/clinic?tab=team' },
    );
    expect(screen.getByRole('tablist', { name: 'Clinic sections' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Team' })).toHaveAttribute('aria-selected', 'true');
  });

  it('switching tabs writes the param and clears search, sort and page', async () => {
    const { user } = renderRoute(<TabBar tabs={tabs} label="Clinic sections" />, {
      path: '/clinic',
      route: '/clinic?q=max&sort=name:asc&page=2&keep=1',
    });
    await user.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/clinic?keep=1&tab=settings');
  });

  it('choosing the first tab removes the param from the URL', async () => {
    const { user } = renderRoute(<TabBar tabs={tabs} param="view" label="Clinic sections" />, {
      path: '/clinic',
      route: '/clinic?view=team',
    });
    await user.click(screen.getByTestId('tab-overview'));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/clinic$/);
  });
});
